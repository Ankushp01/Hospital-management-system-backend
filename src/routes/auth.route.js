import { Router } from 'express';
import { register, login, refresh, logout } from '../controllers/auth.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { upload } from '../middlewares/multer.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { authLimiter } from '../middlewares/rateLimit.middleware.js';
import { verifyCookieCsrf } from '../middlewares/csrf.middleware.js';
import { loginSchema, registerPatientSchema } from '../validators/schemas.js';

const router = Router();

router.post(
    '/register',
    authLimiter,
    upload.single('avatar'),
    validate({ body: registerPatientSchema }),
    register
);

router.post('/login', authLimiter, validate({ body: loginSchema }), login);
router.post('/refresh', authLimiter, verifyCookieCsrf, refresh);
router.post('/logout', verifyCookieCsrf, authenticate, logout);

export default router;
