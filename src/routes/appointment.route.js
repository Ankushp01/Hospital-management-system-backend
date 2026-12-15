import { Router } from 'express';
import {
    makeAppointment,
    removeAppointment,
    updateAppointment,
    getAppointments,
} from '../controllers/appointment.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { authorize } from '../middlewares/authorize.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
    appointmentIdParamSchema,
    createAppointmentSchema,
    paginationQuerySchema,
    updateAppointmentSchema,
} from '../validators/schemas.js';
import { ROLES } from '../constants/roles.js';

const router = Router();

router.use(authenticate);

router.post(
    '/',
    authorize(ROLES.PATIENT),
    validate({ body: createAppointmentSchema }),
    makeAppointment
);

router.get(
    '/',
    authorize(ROLES.PATIENT, ROLES.DOCTOR, ROLES.ADMIN, ROLES.STAFF),
    validate({ query: paginationQuerySchema }),
    getAppointments
);

router.put(
    '/:appointmentId',
    authorize(ROLES.PATIENT, ROLES.DOCTOR, ROLES.ADMIN),
    validate({ params: appointmentIdParamSchema, body: updateAppointmentSchema }),
    updateAppointment
);

router.patch(
    '/:appointmentId',
    authorize(ROLES.PATIENT, ROLES.DOCTOR, ROLES.ADMIN),
    validate({ params: appointmentIdParamSchema, body: updateAppointmentSchema }),
    updateAppointment
);

router.delete(
    '/:appointmentId',
    authorize(ROLES.PATIENT, ROLES.DOCTOR, ROLES.ADMIN),
    validate({ params: appointmentIdParamSchema }),
    removeAppointment
);

export default router;
