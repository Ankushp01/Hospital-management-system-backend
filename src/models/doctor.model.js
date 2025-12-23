import mongoose from 'mongoose'

const doctorSchema = new mongoose.Schema(
    {
        fullName: {
            type: String,
            required:true
        },
        age: {
            type: String,
            required: true
        },
        city: {
            type: String
        },
        specialization: {
            type: String,
            required: true
        },
        // hospital: {
        //     type: mongoose.Types.ObjectId,
        //     ref:"Hospital"
        // }
    },
    { timestamp: true }
)

export const Doctor = mongoose.model('Doctor', doctorSchema)