import mongoose from 'mongoose';

const patientSchema = new mongoose.Schema(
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
        gender: {
            type: String,
            enum: ['M', 'F', 'N', 'Other'],
        },
    },
    { timestamps: true }
);

export const Patient = mongoose.model('Patient', patientSchema);
