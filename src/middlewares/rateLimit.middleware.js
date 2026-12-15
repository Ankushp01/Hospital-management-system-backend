import { rateLimit } from 'express-rate-limit';
import { env } from '../config/environment.js';

export const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: env.isTest ? 1000 : 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        message: 'Too many authentication attempts, please try again later.',
    },
});

export const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: env.isTest ? 5000 : 300,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        message: 'Too many requests, please try again later.',
    },
});
