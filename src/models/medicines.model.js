import mongoose from 'mongoose';

const medicineSchema = new mongoose.Schema(
    {
        doctor: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Doctor',
            required: true
        },
        patient: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Patient',
            required: true
        },
        medicines: {
            type: Array,
            required: true
        },
        // diseaseName: {
        //   type: String,
        // },
        // diagnosis: {
        //   type: String,
        // }
    },
    { timestamps: true }
);

export const Medicine = mongoose.model("Medicine", medicineSchema);
