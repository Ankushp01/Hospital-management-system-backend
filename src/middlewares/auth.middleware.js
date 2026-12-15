import jwt from 'jsonwebtoken';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { User } from '../models/user.model.js';
import { env } from '../config/environment.js';

export const authenticate = asyncHandler(async (req, _res, next) => {
    const authHeader = req.header('Authorization');
    const bearerToken =
        authHeader && authHeader.startsWith('Bearer ')
            ? authHeader.slice(7).trim()
            : null;
    const token = bearerToken || req.cookies?.accessToken || null;

    if (!token) {
        throw new ApiError(401, 'Authentication required');
    }

    let decodedToken;
    try {
        decodedToken = jwt.verify(token, env.accessTokenSecret);
    } catch (error) {
        if (error.name === 'TokenExpiredError') {
            throw new ApiError(401, 'Access token expired');
        }
        throw new ApiError(401, 'Invalid access token');
    }

    const user = await User.findById(decodedToken._id);
    if (!user || !user.isActive) {
        throw new ApiError(401, 'Invalid authentication session');
    }

    req.user = user;
    next();
});
