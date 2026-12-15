/**
 * Idempotent Legacy Data Migration Script
 *
 * Safely upgrades legacy Appointment and Medicine documents to the hardened schema:
 * - Resolves Appointment.patientId from User._id -> Patient._id when needed
 * - Resolves Appointment.doctorId from Doctor.fullName -> Doctor._id when missing
 * - Normalizes legacy Appointment status/confirmationByDoctor -> Scheduled/Confirmed/Completed/Cancelled
 * - Copies legacy Medicine.doctor -> doctorId and Medicine.patient -> patientId
 * - Reports missing references and duplicate active slots without destructive changes
 *
 * Usage:
 *   node src/migrations/migrateLegacyData.js --dry-run
 *   node src/migrations/migrateLegacyData.js --execute
 */

import { connectDB, disconnectDB } from '../config/database.js';
import { Patient } from '../models/patient.model.js';
import { Doctor } from '../models/doctor.model.js';
import { ACTIVE_APPOINTMENT_STATUSES, APPOINTMENT_STATUS } from '../constants/roles.js';
import mongoose from 'mongoose';

const isExecute = process.argv.includes('--execute');
const isDryRun = process.argv.includes('--dry-run') || !isExecute;

function mapLegacyStatus(doc) {
    if (Object.values(APPOINTMENT_STATUS).includes(doc.status)) {
        return doc.status;
    }
    if (doc.confirmationByDoctor === 'cancelled') return APPOINTMENT_STATUS.CANCELLED;
    if (doc.status === 'done') return APPOINTMENT_STATUS.COMPLETED;
    if (doc.confirmationByDoctor === 'confirmed') return APPOINTMENT_STATUS.CONFIRMED;
    return APPOINTMENT_STATUS.SCHEDULED;
}

export async function runLegacyMigration({ execute = false } = {}) {
    const db = mongoose.connection.db;
    const appointmentsCol = db.collection('appointments');
    const medicinesCol = db.collection('medicines');

    const beforeCounts = {
        appointments: await appointmentsCol.countDocuments(),
        medicines: await medicinesCol.countDocuments(),
        patients: await Patient.countDocuments(),
        doctors: await Doctor.countDocuments(),
    };

    const patientByUserId = new Map();
    const patientIds = new Set();
    for (const p of await Patient.find().lean()) {
        patientIds.add(p._id.toString());
        if (p.userId) patientByUserId.set(p.userId.toString(), p._id);
    }

    const doctorByName = new Map();
    const doctorIds = new Set();
    for (const d of await Doctor.find().lean()) {
        doctorIds.add(d._id.toString());
        doctorByName.set(d.fullName.trim().toLowerCase(), d);
    }

    const report = {
        mode: execute ? 'execute' : 'dry-run',
        beforeCounts,
        appointmentsUpdated: 0,
        medicinesUpdated: 0,
        missingReferences: [],
        duplicateActiveSlots: [],
    };

    // 1. Audit & migrate Appointment documents
    const allAppointments = await appointmentsCol.find().toArray();
    const slotMap = new Map();

    for (const appt of allAppointments) {
        const updates = {};

        // Resolve patientId if stored as User._id instead of Patient._id
        const pidStr = appt.patientId?.toString();
        if (pidStr && !patientIds.has(pidStr)) {
            const mappedPatientId = patientByUserId.get(pidStr);
            if (mappedPatientId) {
                updates.patientId = mappedPatientId;
            } else {
                report.missingReferences.push({
                    collection: 'appointments',
                    _id: appt._id.toString(),
                    field: 'patientId',
                    value: pidStr,
                });
            }
        }

        // Resolve doctorId if missing (legacy stored doctor name string in `doctor`)
        let resolvedDoctorId = appt.doctorId;
        if (!resolvedDoctorId && appt.doctor) {
            const docRecord = doctorByName.get(String(appt.doctor).trim().toLowerCase());
            if (docRecord) {
                updates.doctorId = docRecord._id;
                updates.doctorName = docRecord.fullName;
                resolvedDoctorId = docRecord._id;
            } else {
                report.missingReferences.push({
                    collection: 'appointments',
                    _id: appt._id.toString(),
                    field: 'doctor',
                    value: appt.doctor,
                });
            }
        }

        const nextStatus = mapLegacyStatus(appt);
        if (appt.status !== nextStatus) {
            updates.status = nextStatus;
        }

        if (resolvedDoctorId && ACTIVE_APPOINTMENT_STATUSES.includes(nextStatus) && appt.date && appt.timeSlot) {
            const dateKey = new Date(appt.date).toISOString().split('T')[0];
            const slotKey = `${resolvedDoctorId.toString()}|${dateKey}|${appt.timeSlot}`;
            if (slotMap.has(slotKey)) {
                report.duplicateActiveSlots.push({
                    slotKey,
                    existingId: slotMap.get(slotKey),
                    duplicateId: appt._id.toString(),
                });
            } else {
                slotMap.set(slotKey, appt._id.toString());
            }
        }

        if (Object.keys(updates).length > 0) {
            report.appointmentsUpdated += 1;
            if (execute) {
                await appointmentsCol.updateOne({ _id: appt._id }, { $set: updates });
            }
        }
    }

    // 2. Audit & migrate Medicine (Prescription) documents
    const allMedicines = await medicinesCol.find().toArray();
    for (const med of allMedicines) {
        const updates = {};
        if (!med.doctorId && med.doctor) {
            updates.doctorId = med.doctor;
        }
        if (!med.patientId && med.patient) {
            updates.patientId = med.patient;
        }
        if (Object.keys(updates).length > 0) {
            report.medicinesUpdated += 1;
            if (execute) {
                await medicinesCol.updateOne({ _id: med._id }, { $set: updates });
            }
        }
    }

    report.afterCounts = {
        appointments: await appointmentsCol.countDocuments(),
        medicines: await medicinesCol.countDocuments(),
        patients: await Patient.countDocuments(),
        doctors: await Doctor.countDocuments(),
    };

    return report;
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('migrateLegacyData.js')) {
    connectDB()
        .then(async () => {
            const report = await runLegacyMigration({ execute: !isDryRun });
            console.log('[MIGRATION REPORT]', JSON.stringify(report, null, 2));
            await disconnectDB();
        })
        .catch(async (err) => {
            console.error('[MIGRATION] Failed:', err.message);
            await disconnectDB().catch(() => {});
            process.exit(1);
        });
}
