import { ApiError } from '../utils/ApiError.js';
import { env } from '../config/environment.js';

export function errorHandler(err, _req, res, _next) {
    let statusCode = err?.statusCode || 500;
    let message = err?.message || 'Internal Server Error';
    let errors = err?.errors || [];

    if (!(err instanceof ApiError)) {
        if (err?.name === 'ValidationError') {
            statusCode = 400;
            message = Object.values(err.errors || {})
                .map((e) => e.message)
                .join('; ') || 'Validation failed';
        } else if (err?.name === 'CastError') {
            statusCode = 400;
            message = `Invalid ${err.path || 'identifier'}`;
        } else if (err?.code === 11000) {
            statusCode = 409;
            message = 'Resource conflict: duplicate record already exists';
        } else if (err?.name === 'MulterError') {
            statusCode = 400;
            message = err.message || 'File upload error';
        } else if (statusCode === 500 && env.isProd) {
            message = 'Internal Server Error';
        }
    }

    const payload = {
        success: false,
        message,
        ...(errors.length > 0 ? { errors } : {}),
        ...(!env.isProd && err?.stack ? { stack: err.stack } : {}),
    };

    return res.status(statusCode).json(payload);
}
