import mongoose from 'mongoose'

const appointmentSchema = new mongoose.Schema(
    {
        patientId: {
            type: mongoose.Types.ObjectId,
            ref: 'Patient',
            required: true
        },
        patientName: {
            type: String,
            // ref: 'User',
            required: true
        },
        date: {
            type: Date,
            required: true
        },
        status: {
            type: String,
            enum: ['pending', 'done'],
            default: 'pending'
        },
        timeSlot: {
            type: String,
            required: true
        },
        doctor: {
            type: String,
            required: true
        },
        confirmationByDoctor: {
            type: String,
            enum: ['confirmed', 'pending', 'cancelled'],
            default: 'pending',
            required: true
        },
        expiresAt: {
            type: Date,
            default: () => Date.now() + 24 * 60 * 60 * 1000, // expires in 24h
            index: { expires: 0 }
        }
    },
    {
        timestamps: true // Fixed typo: was "Timestamp"
    }
)

export const Appointment = mongoose.model("Appointment", appointmentSchema)