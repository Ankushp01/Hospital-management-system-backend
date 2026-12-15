import { Router } from 'express';
import { getPatients } from '../controllers/user.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { authorize } from '../middlewares/authorize.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { paginationQuerySchema } from '../validators/schemas.js';
import { ROLES } from '../constants/roles.js';

const router = Router();

router.get(
    '/',
    authenticate,
    authorize(ROLES.ADMIN, ROLES.STAFF, ROLES.DOCTOR),
    validate({ query: paginationQuerySchema }),
    getPatients
);

export default router;
