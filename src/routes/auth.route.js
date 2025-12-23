import mongoose from 'mongoose'
import { login, registerUser, registerAdmin, logOut } from '../controllers/user.controller.js'
import { Router } from 'express'
import { verifyToken } from '../middlewares/auth.middleware.js'
import { upload } from '../middlewares/multer.middleware.js'

const router = Router()

router.route('/register').post(
    upload.single('avatar'),
    registerUser
);

router.route('/register/admin').post(registerAdmin)
router.route('/login').post(login)
router.route('/logout').post(verifyToken, logOut)

export default router