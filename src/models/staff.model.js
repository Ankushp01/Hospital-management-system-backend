import mongoose from 'mongoose';

const staffSchema = new mongoose.Schema(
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
        work: {
            type: String,
            required: true,
            trim: true,
        },
        dateOfJoining: {
            type: String,
            trim: true,
        },
    },
    { timestamps: true }
);

export const Staff = mongoose.model('Staff', staffSchema);
