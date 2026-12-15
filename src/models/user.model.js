import crypto from 'crypto';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import { ALL_ROLES } from '../constants/roles.js';
import { env } from '../config/environment.js';

const userSchema = new mongoose.Schema(
    {
        fullName: {
            type: String,
            required: true,
            trim: true,
        },
        avatar: {
            type: String,
            default: null,
        },
        profession: {
            type: String,
            enum: ALL_ROLES,
            required: true,
        },
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
        },
        password: {
            type: String,
            required: true,
            select: false,
        },
        refreshTokenHash: {
            type: String,
            default: null,
            select: false,
        },
        refreshTokenExpiresAt: {
            type: Date,
            default: null,
            select: false,
        },
        isActive: {
            type: Boolean,
            default: true,
        },
    },
    {
        timestamps: true,
    }
);

userSchema.pre('save', async function (next) {
    if (!this.isModified('password')) return next();

    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
});

userSchema.methods.generateAccessToken = function () {
    return jwt.sign(
        {
            _id: this._id.toString(),
            fullName: this.fullName,
            profession: this.profession,
        },
        env.accessTokenSecret,
        { expiresIn: env.accessTokenExpiry }
    );
};

userSchema.methods.generateRefreshToken = function () {
    return jwt.sign(
        {
            _id: this._id.toString(),
            jti: crypto.randomUUID(),
        },
        env.refreshTokenSecret,
        { expiresIn: env.refreshTokenExpiry }
    );
};

userSchema.methods.passwordCheck = async function (plainPassword) {
    return bcrypt.compare(plainPassword, this.password);
};

userSchema.statics.hashToken = function (token) {
    return crypto.createHash('sha256').update(token).digest('hex');
};

export const User = mongoose.model('User', userSchema);
