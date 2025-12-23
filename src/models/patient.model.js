import mongoose from 'mongoose';

const patientSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Types.ObjectId,
      ref: 'User'
    },
    fullName: {
      type: String,
      required: true
    },
    age: {
      type: String,
    },
    gender: {
      type: String,
      enum: ['M', 'F', 'N']
    },
    medicine: {
      type: String,
    },
    byDoctor: {
      type: Array,
    }
    // diseaseName: {
    //   type: String,
    // },
    // diagnosis: {
    //   type: String,
    // }
  },
  { timestamps: true }
);

export const Patient = mongoose.model("Patient", patientSchema);
