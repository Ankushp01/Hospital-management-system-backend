import { Router } from 'express';
import { getAllDoctors } from '../controllers/user.controller.js';
import { validate } from '../middlewares/validate.middleware.js';
import { paginationQuerySchema } from '../validators/schemas.js';

const router = Router();

router.get('/', validate({ query: paginationQuerySchema }), getAllDoctors);

export default router;
