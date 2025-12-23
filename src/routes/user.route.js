import mongoose from 'mongoose'
import { updateUser, getUserDetails, getUserList } from '../controllers/user.controller.js'
import { Router } from 'express'
import { verifyToken } from '../middlewares/auth.middleware.js'


const router = Router()

router.route('/update').patch(verifyToken, updateUser)
router.route('/me').get(verifyToken, getUserDetails)
router.route('/').get(verifyToken, getUserList)

export default router