import { Appointment } from '../models/appointment.model.js';
import { Doctor } from '../models/doctor.model.js';
import { Patient } from '../models/patient.model.js';
import { ApiError } from '../utils/ApiError.js';
import {
    ACTIVE_APPOINTMENT_STATUSES,
    APPOINTMENT_STATUS,
    ROLES,
    VALID_APPOINTMENT_TRANSITIONS,
} from '../constants/roles.js';
import { toAppointmentDTO } from '../dtos/index.js';

function parseAppointmentDateTime(dateStr, timeSlot) {
    const parsed = new Date(dateStr);
    if (Number.isNaN(parsed.getTime())) {
        throw new ApiError(400, 'Invalid appointment date');
    }

    const [hours, minutes] = timeSlot.split(':').map(Number);
    if (
        Number.isNaN(hours) ||
        Number.isNaN(minutes) ||
        hours < 0 ||
        hours > 23 ||
        minutes < 0 ||
        minutes > 59
    ) {
        throw new ApiError(400, 'Invalid time slot format');
    }

    // Normalize stored date to UTC midnight for consistent slot uniqueness
    const normalizedDate = new Date(
        Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate(), 0, 0, 0, 0)
    );
    const scheduledDateTime = new Date(
        Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate(), hours, minutes, 0, 0)
    );

    if (scheduledDateTime.getTime() <= Date.now()) {
        throw new ApiError(400, 'Appointments cannot be scheduled in the past');
    }

    return { normalizedDate, scheduledDateTime };
}

export async function createAppointment({ user, doctorId, date, timeSlot, notes }) {
    const patient = await Patient.findOne({ userId: user._id });
    if (!patient) {
        throw new ApiError(404, 'Patient profile not found for this account');
    }

    const doctor = await Doctor.findById(doctorId);
    if (!doctor) {
        throw new ApiError(404, 'Selected doctor not found');
    }

    if (Array.isArray(doctor.availableSlots) && doctor.availableSlots.length > 0) {
        if (!doctor.availableSlots.includes(timeSlot)) {
            throw new ApiError(400, `Time slot ${timeSlot} is not in doctor's available schedule`);
        }
    }

    const { normalizedDate } = parseAppointmentDateTime(date, timeSlot);

    // Prevent the same patient from double-booking overlapping slots
    const patientOverlap = await Appointment.findOne({
        patientId: patient._id,
        date: normalizedDate,
        timeSlot,
        status: { $in: ACTIVE_APPOINTMENT_STATUSES },
    });
    if (patientOverlap) {
        throw new ApiError(409, 'You already have an active appointment at this date and time slot');
    }

    try {
        const appointment = await Appointment.create({
            patientId: patient._id,
            patientName: patient.fullName,
            doctorId: doctor._id,
            doctorName: doctor.fullName,
            date: normalizedDate,
            timeSlot,
            status: APPOINTMENT_STATUS.SCHEDULED,
            notes,
        });

        const populated = await Appointment.findById(appointment._id)
            .populate('patientId', 'fullName')
            .populate('doctorId', 'fullName specialization');

        return toAppointmentDTO(populated);
    } catch (error) {
        if (error?.code === 11000) {
            throw new ApiError(409, 'This time slot is already booked for the selected doctor');
        }
        throw error;
    }
}

export async function listAppointments({ user, page = 1, limit = 20, status }) {
    const filter = {};

    if (user.profession === ROLES.PATIENT) {
        const patient = await Patient.findOne({ userId: user._id });
        if (!patient) {
            return { items: [], pagination: { page, limit, total: 0, totalPages: 0 } };
        }
        filter.patientId = patient._id;
    } else if (user.profession === ROLES.DOCTOR) {
        const doctor = await Doctor.findOne({ userId: user._id });
        if (!doctor) {
            return { items: [], pagination: { page, limit, total: 0, totalPages: 0 } };
        }
        filter.doctorId = doctor._id;
    } else if (user.profession !== ROLES.ADMIN && user.profession !== ROLES.STAFF) {
        throw new ApiError(403, 'Not authorized to view appointments');
    }

    if (status) {
        filter.status = status;
    }

    const skip = (page - 1) * limit;
    const [appointments, total] = await Promise.all([
        Appointment.find(filter)
            .populate('patientId', 'fullName')
            .populate('doctorId', 'fullName specialization')
            .sort({ date: 1, timeSlot: 1 })
            .skip(skip)
            .limit(limit),
        Appointment.countDocuments(filter),
    ]);

    return {
        items: appointments.map(toAppointmentDTO),
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
        },
    };
}

async function resolveAppointmentOwnership(user, appointment) {
    if (user.profession === ROLES.ADMIN) {
        return { isOwner: true, isPatient: false, isDoctor: false, isAdmin: true };
    }
    if (user.profession === ROLES.PATIENT) {
        const patient = await Patient.findOne({ userId: user._id });
        const isPatient = Boolean(patient && appointment.patientId.equals(patient._id));
        return { isOwner: isPatient, isPatient, isDoctor: false, isAdmin: false };
    }
    if (user.profession === ROLES.DOCTOR) {
        const doctor = await Doctor.findOne({ userId: user._id });
        const isDoctor = Boolean(doctor && appointment.doctorId.equals(doctor._id));
        return { isOwner: isDoctor, isPatient: false, isDoctor, isAdmin: false };
    }
    return { isOwner: false, isPatient: false, isDoctor: false, isAdmin: false };
}

export async function updateAppointment({ user, appointmentId, updates }) {
    const existing = await Appointment.findById(appointmentId);
    if (!existing) {
        throw new ApiError(404, 'Appointment not found');
    }

    const { isOwner, isPatient } = await resolveAppointmentOwnership(user, existing);
    if (!isOwner) {
        throw new ApiError(403, 'You do not have permission to modify this appointment');
    }

    if (updates.status && updates.status !== existing.status) {
        const allowedNext = VALID_APPOINTMENT_TRANSITIONS[existing.status] || [];
        if (!allowedNext.includes(updates.status)) {
            throw new ApiError(
                400,
                `Invalid status transition from ${existing.status} to ${updates.status}`
            );
        }
        if (isPatient && updates.status !== APPOINTMENT_STATUS.CANCELLED) {
            throw new ApiError(403, 'Patients can only cancel their appointments');
        }
        existing.status = updates.status;
    }

    if (updates.date !== undefined || updates.timeSlot !== undefined) {
        if (!ACTIVE_APPOINTMENT_STATUSES.includes(existing.status)) {
            throw new ApiError(400, 'Cannot reschedule a completed, cancelled, or no-show appointment');
        }
        const targetDate = updates.date ?? existing.date.toISOString();
        const targetSlot = updates.timeSlot ?? existing.timeSlot;
        const { normalizedDate } = parseAppointmentDateTime(targetDate, targetSlot);

        const patientOverlap = await Appointment.findOne({
            _id: { $ne: existing._id },
            patientId: existing.patientId,
            date: normalizedDate,
            timeSlot: targetSlot,
            status: { $in: ACTIVE_APPOINTMENT_STATUSES },
        });
        if (patientOverlap) {
            throw new ApiError(409, 'Patient already has an active appointment at this date and time slot');
        }

        existing.date = normalizedDate;
        existing.timeSlot = targetSlot;
    }

    if (updates.notes !== undefined) {
        existing.notes = updates.notes;
    }

    try {
        await existing.save();
    } catch (error) {
        if (error?.code === 11000) {
            throw new ApiError(409, 'This time slot is already booked for the selected doctor');
        }
        throw error;
    }

    const populated = await Appointment.findById(existing._id)
        .populate('patientId', 'fullName')
        .populate('doctorId', 'fullName specialization');

    return toAppointmentDTO(populated);
}

export async function cancelAppointment({ user, appointmentId }) {
    return updateAppointment({
        user,
        appointmentId,
        updates: { status: APPOINTMENT_STATUS.CANCELLED },
    });
}
