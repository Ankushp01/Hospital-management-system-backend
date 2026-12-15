import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { ApiError } from '../utils/ApiError.js';
import { User } from '../models/user.model.js';
import { Doctor } from '../models/doctor.model.js';
import { Patient } from '../models/patient.model.js';
import { Staff } from '../models/staff.model.js';
import { Appointment } from '../models/appointment.model.js';
import { ROLES } from '../constants/roles.js';
import { toDoctorDTO, toPatientDTO, toUserDTO } from '../dtos/index.js';
import { getProfileForUser, provisionUserByAdmin } from '../services/auth.service.js';

export const getUserDetails = asyncHandler(async (req, res) => {
    const profile = await getProfileForUser(req.user);
    return res
        .status(200)
        .json(new ApiResponse(200, toUserDTO(req.user, profile), 'User profile retrieved'));
});

export const updateUser = asyncHandler(async (req, res) => {
    const { fullName, profileData } = req.body;
    const user = await User.findById(req.user._id);
    if (!user) {
        throw new ApiError(404, 'User not found');
    }

    if (fullName) {
        user.fullName = fullName;
    }

    const modelMap = {
        [ROLES.DOCTOR]: Doctor,
        [ROLES.PATIENT]: Patient,
        [ROLES.STAFF]: Staff,
    };

    const ProfileModel = modelMap[user.profession];
    let updatedProfile = null;
    if (ProfileModel) {
        const updateFields = {
            ...(fullName ? { fullName } : {}),
            ...(profileData || {}),
        };
        if (Object.keys(updateFields).length > 0) {
            updatedProfile = await ProfileModel.findOneAndUpdate(
                { userId: user._id },
                { $set: updateFields },
                { new: true, runValidators: true }
            );
        } else {
            updatedProfile = await ProfileModel.findOne({ userId: user._id });
        }
    }

    await user.save();

    return res
        .status(200)
        .json(new ApiResponse(200, toUserDTO(user, updatedProfile), 'User updated successfully'));
});

export const getUserList = asyncHandler(async (req, res) => {
    const { page = 1, limit = 20, profession } = req.validatedQuery || {};
    const filter = {};
    if (profession) {
        filter.profession = profession;
    }

    const skip = (page - 1) * limit;
    const [users, total] = await Promise.all([
        User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
        User.countDocuments(filter),
    ]);

    return res.status(200).json(
        new ApiResponse(
            200,
            {
                items: users.map((u) => toUserDTO(u)),
                pagination: {
                    page,
                    limit,
                    total,
                    totalPages: Math.ceil(total / limit),
                },
            },
            'Users retrieved successfully'
        )
    );
});

export const createUserByAdmin = asyncHandler(async (req, res) => {
    const created = await provisionUserByAdmin(req.body);
    return res
        .status(201)
        .json(new ApiResponse(201, created, `${created.profession} account created successfully`));
});

export const getAllDoctors = asyncHandler(async (req, res) => {
    const { page = 1, limit = 50 } = req.validatedQuery || {};
    const skip = (page - 1) * limit;
    const [doctors, total] = await Promise.all([
        Doctor.find().populate('userId', 'avatar').sort({ fullName: 1 }).skip(skip).limit(limit),
        Doctor.countDocuments(),
    ]);

    return res.status(200).json(
        new ApiResponse(
            200,
            doctors.map(toDoctorDTO),
            'Doctors retrieved successfully',
            { page, limit, total, totalPages: Math.ceil(total / limit) }
        )
    );
});

export const getPatients = asyncHandler(async (req, res) => {
    const { page = 1, limit = 20 } = req.validatedQuery || {};
    const skip = (page - 1) * limit;

    let filter = {};
    if (req.user.profession === ROLES.DOCTOR) {
        const doctor = await Doctor.findOne({ userId: req.user._id });
        if (!doctor) {
            return res.status(200).json(new ApiResponse(200, { items: [], pagination: { page, limit, total: 0, totalPages: 0 } }));
        }
        const patientIds = await Appointment.distinct('patientId', { doctorId: doctor._id });
        filter = { _id: { $in: patientIds } };
    }

    const [patients, total] = await Promise.all([
        Patient.find(filter).sort({ fullName: 1 }).skip(skip).limit(limit),
        Patient.countDocuments(filter),
    ]);

    return res.status(200).json(
        new ApiResponse(
            200,
            {
                items: patients.map(toPatientDTO),
                pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
            },
            'Patients retrieved successfully'
        )
    );
});
