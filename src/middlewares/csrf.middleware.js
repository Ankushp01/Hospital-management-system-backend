import { env } from '../config/environment.js';
import { ApiError } from '../utils/ApiError.js';

export function verifyCookieCsrf(req, _res, next) {
    const origin = req.header('Origin');
    if (origin && !env.allowedOrigins.includes(origin)) {
        return next(new ApiError(403, 'Cross-origin request rejected'));
    }

    if (env.isProd && !origin && req.header('X-Requested-With') !== 'XMLHttpRequest') {
        return next(new ApiError(403, 'Missing CSRF verification header'));
    }

    return next();
}
