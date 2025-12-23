import { makeAppointment, removeAppointment, updateAppointment, getAppointments } from '../controllers/appointment.controller.js'
import { Router } from 'express'
import { verifyToken } from '../middlewares/auth.middleware.js'

const router = Router()

router.route('/').post(verifyToken, makeAppointment)
router.route('/').get(verifyToken, getAppointments)
router.route('/:appointmentId').delete(verifyToken, removeAppointment)
router.route('/:appointmentId').put(verifyToken, updateAppointment)

export default router