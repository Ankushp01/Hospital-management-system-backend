import { Medicine } from '../models/medicines.model.js';
import { Doctor } from '../models/doctor.model.js';
import { Patient } from '../models/patient.model.js';
import { Appointment } from '../models/appointment.model.js';
import { ApiError } from '../utils/ApiError.js';
import { ROLES } from '../constants/roles.js';
import { toPrescriptionDTO } from '../dtos/index.js';

export async function createPrescription({ user, patientId, appointmentId, medicines, notes }) {
    const doctor = await Doctor.findOne({ userId: user._id });
    if (!doctor) {
        throw new ApiError(404, 'Doctor profile not found for this account');
    }

    const patient = await Patient.findById(patientId);
    if (!patient) {
        throw new ApiError(404, 'Patient not found');
    }

    if (appointmentId) {
        const appointment = await Appointment.findById(appointmentId);
        if (
            !appointment ||
            !appointment.doctorId.equals(doctor._id) ||
            !appointment.patientId.equals(patient._id)
        ) {
            throw new ApiError(403, 'Appointment does not belong to this doctor and patient');
        }
    } else {
        const hasRelationship = await Appointment.exists({
            doctorId: doctor._id,
            patientId: patient._id,
        });
        if (!hasRelationship) {
            throw new ApiError(
                403,
                'Doctors can only prescribe for patients who have an appointment with them'
            );
        }
    }

    const prescription = await Medicine.create({
        doctorId: doctor._id,
        patientId: patient._id,
        appointmentId: appointmentId || null,
        medicines,
        notes,
    });

    const populated = await Medicine.findById(prescription._id)
        .populate('doctorId', 'fullName specialization')
        .populate('patientId', 'fullName');

    return toPrescriptionDTO(populated);
}

export async function listPrescriptions({ user, patientIdParam = null, page = 1, limit = 20 }) {
    const filter = {};

    if (user.profession === ROLES.PATIENT) {
        const patient = await Patient.findOne({ userId: user._id });
        if (!patient) {
            return { items: [], pagination: { page, limit, total: 0, totalPages: 0 } };
        }
        if (patientIdParam && !patient._id.equals(patientIdParam)) {
            throw new ApiError(403, 'Patients can only access their own prescriptions');
        }
        filter.patientId = patient._id;
    } else if (user.profession === ROLES.DOCTOR) {
        const doctor = await Doctor.findOne({ userId: user._id });
        if (!doctor) {
            return { items: [], pagination: { page, limit, total: 0, totalPages: 0 } };
        }
        filter.doctorId = doctor._id;
        if (patientIdParam) {
            filter.patientId = patientIdParam;
        }
    } else if (user.profession === ROLES.ADMIN) {
        if (patientIdParam) {
            filter.patientId = patientIdParam;
        }
    } else {
        throw new ApiError(403, 'Not authorized to access prescriptions');
    }

    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
        Medicine.find(filter)
            .populate('doctorId', 'fullName specialization')
            .populate('patientId', 'fullName')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit),
        Medicine.countDocuments(filter),
    ]);

    return {
        items: items.map(toPrescriptionDTO),
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
        },
    };
}

export async function deletePrescription({ user, prescriptionId }) {
    const prescription = await Medicine.findById(prescriptionId);
    if (!prescription) {
        throw new ApiError(404, 'Prescription not found');
    }

    if (user.profession === ROLES.DOCTOR) {
        const doctor = await Doctor.findOne({ userId: user._id });
        if (!doctor || !prescription.doctorId.equals(doctor._id)) {
            throw new ApiError(403, 'You can only delete prescriptions you issued');
        }
    } else if (user.profession !== ROLES.ADMIN) {
        throw new ApiError(403, 'Not authorized to delete prescriptions');
    }

    await Medicine.findByIdAndDelete(prescriptionId);
    return { deletedId: prescriptionId };
}
