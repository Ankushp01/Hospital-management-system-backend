import mongoose from 'mongoose';

const medicineSchema = new mongoose.Schema(
    {
        doctorId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Doctor',
            required: true,
        },
        patientId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Patient',
            required: true,
        },
        appointmentId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Appointment',
            default: null,
        },
        medicines: {
            type: [String],
            required: true,
            validate: {
                validator: (arr) => Array.isArray(arr) && arr.length > 0,
                message: 'At least one medicine is required',
            },
        },
        notes: {
            type: String,
            trim: true,
        },
    },
    { timestamps: true }
);

medicineSchema.index({ patientId: 1, createdAt: -1 });
medicineSchema.index({ doctorId: 1, createdAt: -1 });

export const Medicine = mongoose.model('Medicine', medicineSchema);
