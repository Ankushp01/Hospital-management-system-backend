import { Router } from 'express';
import {
    updateUser,
    getUserDetails,
    getUserList,
    createUserByAdmin,
} from '../controllers/user.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { authorize } from '../middlewares/authorize.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
    adminCreateUserSchema,
    paginationQuerySchema,
    updateProfileSchema,
} from '../validators/schemas.js';
import { ROLES } from '../constants/roles.js';

const router = Router();

router.get('/me', authenticate, getUserDetails);
router.patch('/update', authenticate, validate({ body: updateProfileSchema }), updateUser);

// Admin-only user management
router.get(
    '/',
    authenticate,
    authorize(ROLES.ADMIN),
    validate({ query: paginationQuerySchema }),
    getUserList
);
router.post(
    '/',
    authenticate,
    authorize(ROLES.ADMIN),
    validate({ body: adminCreateUserSchema }),
    createUserByAdmin
);

export default router;
