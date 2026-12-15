import { ApiError } from '../utils/ApiError.js';

export function authorize(...allowedRoles) {
    return (req, _res, next) => {
        if (!req.user) {
            return next(new ApiError(401, 'Authentication required'));
        }
        if (!allowedRoles.includes(req.user.profession)) {
            return next(new ApiError(403, 'You do not have permission to perform this action'));
        }
        return next();
    };
}
