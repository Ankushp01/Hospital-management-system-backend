import mongoose from 'mongoose'

const staffSchema = new mongoose.Schema(
    {
        fullName: {
            type: String,
            required: true
        },
        work: {
            type: String,
            required: true
        },
        dateOfJoining: {
            type: String,
        }
    },
    {
        Timestamp: true
    }
)

export const Staff = mongoose.model("Staff", staffSchema)