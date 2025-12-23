import mongoose from 'mongoose'
import { prescriptionByDoctor, viewPrescription, removePrescription } from '../controllers/medicine.controller.js'

import { Router } from 'express'

const router = Router()

router.route('/').post(prescriptionByDoctor)
router.route('/:patientName').get(viewPrescription)
router.route('/').delete(removePrescription)

export default router