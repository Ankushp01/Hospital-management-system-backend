import fs from 'fs';
import { ApiError } from '../utils/ApiError.js';

export function validate(schemas) {
    return (req, _res, next) => {
        try {
            if (schemas.params) {
                req.validatedParams = schemas.params.parse(req.params);
            }
            if (schemas.query) {
                req.validatedQuery = schemas.query.parse(req.query);
            }
            if (schemas.body) {
                req.body = schemas.body.parse(req.body);
            }
            next();
        } catch (err) {
            if (req.file?.path && fs.existsSync(req.file.path)) {
                fs.unlinkSync(req.file.path);
            }
            if (err.name === 'ZodError') {
                const issues = err.issues || err.errors || [];
                const message = issues.map((i) => `${i.path.join('.') || 'field'}: ${i.message}`).join('; ');
                return next(new ApiError(400, message || 'Validation failed', issues));
            }
            return next(err);
        }
    };
}
