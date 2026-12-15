import cors from 'cors';
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/environment.js';
import { apiLimiter } from './middlewares/rateLimit.middleware.js';
import { errorHandler } from './middlewares/error.middleware.js';
import { ApiError } from './utils/ApiError.js';

import userRouter from './routes/user.route.js';
import appointmentRouter from './routes/appointment.route.js';
import authRouter from './routes/auth.route.js';
import doctorRouter from './routes/doctor.route.js';
import medicineRouter from './routes/medicine.route.js';
import patientRouter from './routes/patient.route.js';

const app = express();

app.use(helmet());

app.use(
    cors({
        origin(origin, callback) {
            // Allow requests without Origin header (e.g., curl, mobile apps, tests)
            if (!origin) return callback(null, true);
            if (env.allowedOrigins.includes(origin)) {
                return callback(null, true);
            }
            return callback(new ApiError(403, 'Origin not allowed by CORS'));
        },
        credentials: true,
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
        optionsSuccessStatus: 204,
    })
);

app.use(express.json({ limit: '16kb' }));
app.use(express.urlencoded({ extended: true, limit: '16kb' }));
app.use(cookieParser());
app.use('/api', apiLimiter);

app.get('/api/v1/health', (_req, res) => {
    res.status(200).json({ success: true, status: 'ok' });
});

app.use('/api/v1/auth', authRouter);
app.use('/api/v1/user', userRouter);
app.use('/api/v1/appointment', appointmentRouter);
app.use('/api/v1/doctor', doctorRouter);
app.use('/api/v1/prescription', medicineRouter);
app.use('/api/v1/patient', patientRouter);

app.use((_req, _res, next) => {
    next(new ApiError(404, 'Route not found'));
});

app.use(errorHandler);

export { app };
