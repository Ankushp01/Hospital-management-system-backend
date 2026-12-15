import mongoose from 'mongoose';

const DEFAULT_SLOTS = ['09:00', '09:30', '10:00', '10:30', '11:00', '14:00', '14:30', '15:00'];

const doctorSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            unique: true,
        },
        fullName: {
            type: String,
            required: true,
            trim: true,
        },
        age: {
            type: String,
            trim: true,
        },
        city: {
            type: String,
            trim: true,
        },
        specialization: {
            type: String,
            required: true,
            trim: true,
        },
        hospital: {
            type: String,
            trim: true,
        },
        availableSlots: {
            type: [String],
            default: DEFAULT_SLOTS,
        },
    },
    { timestamps: true }
);

doctorSchema.index({ specialization: 1 });

export const Doctor = mongoose.model('Doctor', doctorSchema);
