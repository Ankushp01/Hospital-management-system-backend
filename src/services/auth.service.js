import fs from 'fs';
import jwt from 'jsonwebtoken';
import { User } from '../models/user.model.js';
import { Patient } from '../models/patient.model.js';
import { Doctor } from '../models/doctor.model.js';
import { Staff } from '../models/staff.model.js';
import { ApiError } from '../utils/ApiError.js';
import { uploadOnCloudinary } from '../utils/cloudinary.js';
import { ROLES } from '../constants/roles.js';
import { env } from '../config/environment.js';
import { toUserDTO } from '../dtos/index.js';
import { hasValidImageSignature } from '../middlewares/multer.middleware.js';

export async function getProfileForUser(user) {
    if (!user) return null;
    if (user.profession === ROLES.PATIENT) {
        return Patient.findOne({ userId: user._id });
    }
    if (user.profession === ROLES.DOCTOR) {
        return Doctor.findOne({ userId: user._id });
    }
    if (user.profession === ROLES.STAFF) {
        return Staff.findOne({ userId: user._id });
    }
    return null;
}

function parseExpiryToDate(expiryStr) {
    const match = String(expiryStr || '7d').match(/^(\d+)([smhd])$/);
    if (!match) {
        return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    }
    const amount = Number(match[1]);
    const unit = match[2];
    const multipliers = { s: 1000, m: 60000, h: 3600000, d: 86400000 };
    return new Date(Date.now() + amount * multipliers[unit]);
}

async function issueSessionTokens(user) {
    const accessToken = user.generateAccessToken();
    const refreshToken = user.generateRefreshToken();

    user.refreshTokenHash = User.hashToken(refreshToken);
    user.refreshTokenExpiresAt = parseExpiryToDate(env.refreshTokenExpiry);
    await user.save({ validateBeforeSave: false });

    return { accessToken, refreshToken };
}

export async function registerPatient(payload, avatarLocalPath = null) {
    const existing = await User.findOne({ email: payload.email.toLowerCase() });
    if (existing) {
        if (avatarLocalPath && fs.existsSync(avatarLocalPath)) {
            fs.unlinkSync(avatarLocalPath);
        }
        throw new ApiError(409, 'User with this email already exists');
    }

    let avatarUrl = null;
    if (avatarLocalPath) {
        if (!hasValidImageSignature(avatarLocalPath)) {
            if (fs.existsSync(avatarLocalPath)) {
                fs.unlinkSync(avatarLocalPath);
            }
            throw new ApiError(400, 'Invalid image file signature');
        }
        if (env.cloudinary.cloudName && env.cloudinary.apiKey && env.cloudinary.apiSecret) {
            const uploaded = await uploadOnCloudinary(avatarLocalPath);
            avatarUrl = uploaded?.secure_url || uploaded?.url || null;
        } else if (fs.existsSync(avatarLocalPath)) {
            fs.unlinkSync(avatarLocalPath);
        }
    }

    // Security: public registration ALWAYS creates a Patient account regardless of client input
    const user = await User.create({
        fullName: payload.fullName,
        email: payload.email,
        password: payload.password,
        profession: ROLES.PATIENT,
        avatar: avatarUrl,
    });

    const patientProfile = await Patient.create({
        userId: user._id,
        fullName: user.fullName,
        age: payload.age,
        gender: payload.gender,
    });

    const { accessToken, refreshToken } = await issueSessionTokens(user);
    return {
        user: toUserDTO(user, patientProfile),
        accessToken,
        refreshToken,
    };
}

export async function provisionUserByAdmin(payload) {
    const existing = await User.findOne({ email: payload.email.toLowerCase() });
    if (existing) {
        throw new ApiError(409, 'User with this email already exists');
    }

    const user = await User.create({
        fullName: payload.fullName,
        email: payload.email,
        password: payload.password,
        profession: payload.profession,
    });

    let profile = null;
    if (payload.profession === ROLES.DOCTOR) {
        if (!payload.specialization) {
            await User.findByIdAndDelete(user._id);
            throw new ApiError(400, 'Specialization is required for Doctor accounts');
        }
        profile = await Doctor.create({
            userId: user._id,
            fullName: user.fullName,
            age: payload.age,
            city: payload.city,
            specialization: payload.specialization,
            hospital: payload.hospital,
            ...(payload.availableSlots?.length ? { availableSlots: payload.availableSlots } : {}),
        });
    } else if (payload.profession === ROLES.PATIENT) {
        profile = await Patient.create({
            userId: user._id,
            fullName: user.fullName,
            age: payload.age,
            gender: payload.gender,
        });
    } else if (payload.profession === ROLES.STAFF) {
        if (!payload.work) {
            await User.findByIdAndDelete(user._id);
            throw new ApiError(400, 'Work role is required for Staff accounts');
        }
        profile = await Staff.create({
            userId: user._id,
            fullName: user.fullName,
            work: payload.work,
            dateOfJoining: payload.dateOfJoining,
        });
    }

    return toUserDTO(user, profile);
}

export async function loginUser({ email, password }) {
    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
    if (!user || !user.isActive) {
        throw new ApiError(401, 'Invalid email or password');
    }

    const isValid = await user.passwordCheck(password);
    if (!isValid) {
        throw new ApiError(401, 'Invalid email or password');
    }

    const { accessToken, refreshToken } = await issueSessionTokens(user);
    const profile = await getProfileForUser(user);

    return {
        user: toUserDTO(user, profile),
        accessToken,
        refreshToken,
    };
}

export async function refreshSession(rawRefreshToken) {
    if (!rawRefreshToken) {
        throw new ApiError(401, 'Refresh token missing');
    }

    let decoded;
    try {
        decoded = jwt.verify(rawRefreshToken, env.refreshTokenSecret);
    } catch {
        throw new ApiError(401, 'Invalid or expired refresh token');
    }

    const user = await User.findById(decoded._id).select('+refreshTokenHash +refreshTokenExpiresAt');
    if (!user || !user.isActive) {
        throw new ApiError(401, 'Session no longer valid');
    }

    const incomingHash = User.hashToken(rawRefreshToken);
    if (!user.refreshTokenHash || user.refreshTokenHash !== incomingHash) {
        // Possible refresh token reuse: revoke active session immediately
        user.refreshTokenHash = null;
        user.refreshTokenExpiresAt = null;
        await user.save({ validateBeforeSave: false });
        throw new ApiError(401, 'Refresh token revoked or reused');
    }

    if (user.refreshTokenExpiresAt && user.refreshTokenExpiresAt < new Date()) {
        user.refreshTokenHash = null;
        user.refreshTokenExpiresAt = null;
        await user.save({ validateBeforeSave: false });
        throw new ApiError(401, 'Refresh token expired');
    }

    const { accessToken, refreshToken } = await issueSessionTokens(user);
    const profile = await getProfileForUser(user);

    return {
        user: toUserDTO(user, profile),
        accessToken,
        refreshToken,
    };
}

export async function logoutUser(userId) {
    await User.findByIdAndUpdate(userId, {
        $set: {
            refreshTokenHash: null,
            refreshTokenExpiresAt: null,
        },
    });
}
