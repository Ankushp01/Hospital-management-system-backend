import jwt from "jsonwebtoken";
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js'
import { User } from '../models/user.model.js'

export const verifyToken = asyncHandler(async (req, _, next) => {
    try {
        // Debug: Log all relevant headers and cookies
        console.log("🔍 Auth Debug:");
        console.log("Cookies:", req.cookies);
        console.log("Authorization header:", req.headers.authorization);
        
        const token = req.cookies.accessToken || req.header("Authorization")?.replace('Bearer ', '')
        console.log("Extracted token:", token ? `${token.substring(0, 20)}...` : 'No token found');
        
        if (!token) {
            console.log("❌ No token provided");
            throw new ApiError(401, "Access token missing");
        }

        console.log("🔑 Verifying token with secret:", !!process.env.ACCESS_TOKEN_SECRET);
        const decodedToken = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET)
        console.log("✅ Token decoded, user ID:", decodedToken._id);

        const user = await User.findById(decodedToken?._id).select("-password -refreshToken")
        console.log("👤 User found:", !!user);

        if (!user) {
            console.log("❌ User not found in database");
            throw new ApiError(401, "Invalid access token - user not found");
        }

        req.user = user;
        console.log("✅ Authentication successful for user:", user.email);
        next();
    } catch (error) {
        console.log('❌ Auth error:', error.message);
        
        // Handle JWT specific errors
        if (error.name === 'JsonWebTokenError') {
            console.log("JWT Error: Token is malformed");
            throw new ApiError(401, "Invalid access token format");
        } else if (error.name === 'TokenExpiredError') {
            console.log("JWT Error: Token has expired");
            throw new ApiError(401, "Access token expired");
        } else if (error instanceof ApiError) {
            // Re-throw ApiError instances
            throw error;
        } else {
            // Handle any other unexpected errors
            console.log("Unexpected auth error:", error);
            throw new ApiError(500, "Authentication failed");
        }
    }
})
