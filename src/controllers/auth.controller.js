import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { env } from '../config/environment.js';
import * as authService from '../services/auth.service.js';

function getRefreshCookieOptions() {
    return {
        httpOnly: true,
        secure: env.cookieSecure,
        sameSite: env.cookieSameSite,
        path: '/api/v1/auth',
        maxAge: 7 * 24 * 60 * 60 * 1000,
    };
}

export const register = asyncHandler(async (req, res) => {
    const { user, accessToken, refreshToken } = await authService.registerPatient(
        req.body,
        req.file?.path || null
    );

    return res
        .status(201)
        .cookie('refreshToken', refreshToken, getRefreshCookieOptions())
        .json(
            new ApiResponse(201, { user, accessToken }, 'Patient registered successfully')
        );
});

export const login = asyncHandler(async (req, res) => {
    const { user, accessToken, refreshToken } = await authService.loginUser(req.body);

    return res
        .status(200)
        .cookie('refreshToken', refreshToken, getRefreshCookieOptions())
        .json(
            new ApiResponse(200, { user, accessToken }, 'Logged in successfully')
        );
});

export const refresh = asyncHandler(async (req, res) => {
    const rawRefreshToken = req.cookies?.refreshToken;
    const { user, accessToken, refreshToken } = await authService.refreshSession(rawRefreshToken);

    return res
        .status(200)
        .cookie('refreshToken', refreshToken, getRefreshCookieOptions())
        .json(
            new ApiResponse(200, { user, accessToken }, 'Session refreshed successfully')
        );
});

export const logout = asyncHandler(async (req, res) => {
    await authService.logoutUser(req.user._id);

    const { maxAge: _maxAge, ...clearOptions } = getRefreshCookieOptions();
    return res
        .status(200)
        .clearCookie('refreshToken', clearOptions)
        .json(new ApiResponse(200, {}, 'Logged out successfully'));
});
