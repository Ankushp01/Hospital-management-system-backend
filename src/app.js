import cors from 'cors'
import cookieParser from 'cookie-parser'
import express from 'express'

const app = express()

app.use(cors({
  origin: 'http://localhost:5173', // Your frontend URL
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Cookie']
}));

app.use(express.json({ limit: '16kb' }))
app.use(express.static('public'))
app.use(express.urlencoded({ extended: true, limit: '16kb' }))
app.use(cookieParser())
app.use((req, res, next) => {
  console.log(`🌐 ${req.method} ${req.url}`);
  console.log('📦 Body:', req.body);
  next();
});

//route
import userRouter from './routes/user.route.js'
import appointmentRouter from './routes/appointment.route.js'
import authRouter from './routes/auth.route.js'
import doctorRouter from './routes/doctor.route.js'
import medicineRouter from './routes/medicine.route.js'
// import { verifyToken } from './middlewares/controllers/auth.middleware.js';

app.use('/api/v1/auth', authRouter)
app.use('/api/v1/user', userRouter)
app.use('/api/v1/appointment', appointmentRouter)
app.use('/api/v1/doctor', doctorRouter)
app.use('/api/v1/prescription', medicineRouter)

export { app }