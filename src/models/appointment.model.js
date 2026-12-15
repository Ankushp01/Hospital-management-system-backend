import mongoose from 'mongoose';
import {
    ALL_APPOINTMENT_STATUSES,
    ACTIVE_APPOINTMENT_STATUSES,
    APPOINTMENT_STATUS,
} from '../constants/roles.js';

const appointmentSchema = new mongoose.Schema(
    {
        patientId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Patient',
            required: true,
        },
        patientName: {
            type: String,
            required: true,
            trim: true,
        },
        doctorId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Doctor',
            required: true,
        },
        doctorName: {
            type: String,
            required: true,
            trim: true,
        },
        date: {
            type: Date,
            required: true,
        },
        timeSlot: {
            type: String,
            required: true,
            trim: true,
        },
        status: {
            type: String,
            enum: ALL_APPOINTMENT_STATUSES,
            default: APPOINTMENT_STATUS.SCHEDULED,
        },
        notes: {
            type: String,
            trim: true,
        },
    },
    {
        timestamps: true,
    }
);

// Concurrency-safe unique slot reservation:
// Prevents two concurrent bookings for the same doctor, date, and timeSlot
// while allowing previously Cancelled/No-show slots to be re-booked.
appointmentSchema.index(
    { doctorId: 1, date: 1, timeSlot: 1 },
    {
        unique: true,
        partialFilterExpression: {
            status: { $in: ACTIVE_APPOINTMENT_STATUSES },
        },
    }
);

appointmentSchema.index({ patientId: 1, date: 1 });
appointmentSchema.index({ doctorId: 1, date: 1 });

export const Appointment = mongoose.model('Appointment', appointmentSchema);
