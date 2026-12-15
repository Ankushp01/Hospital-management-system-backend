import { Router } from 'express';
import {
    prescriptionByDoctor,
    viewPrescriptions,
    removePrescription,
} from '../controllers/medicine.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { authorize } from '../middlewares/authorize.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
    createPrescriptionSchema,
    paginationQuerySchema,
    patientIdParamSchema,
    prescriptionIdParamSchema,
} from '../validators/schemas.js';
import { ROLES } from '../constants/roles.js';

const router = Router();

router.use(authenticate);

router.post(
    '/',
    authorize(ROLES.DOCTOR),
    validate({ body: createPrescriptionSchema }),
    prescriptionByDoctor
);

router.get(
    '/',
    authorize(ROLES.PATIENT, ROLES.DOCTOR, ROLES.ADMIN),
    validate({ query: paginationQuerySchema }),
    viewPrescriptions
);

router.get(
    '/:patientId',
    authorize(ROLES.PATIENT, ROLES.DOCTOR, ROLES.ADMIN),
    validate({ params: patientIdParamSchema, query: paginationQuerySchema }),
    viewPrescriptions
);

router.delete(
    '/:id',
    authorize(ROLES.DOCTOR, ROLES.ADMIN),
    validate({ params: prescriptionIdParamSchema }),
    removePrescription
);

export default router;
