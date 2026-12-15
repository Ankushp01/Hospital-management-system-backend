import { z } from 'zod';
import { ALL_APPOINTMENT_STATUSES, ALL_ROLES } from '../constants/roles.js';

const objectIdRegex = /^[a-f\d]{24}$/i;
export const objectIdSchema = z.string().regex(objectIdRegex, 'Invalid ObjectId format');

export const registerPatientSchema = z.object({
    fullName: z.string().trim().min(2).max(100),
    email: z.string().trim().email().toLowerCase(),
    password: z.string().min(8).max(128),
    age: z.string().trim().max(10).optional(),
    gender: z.enum(['M', 'F', 'N', 'Other']).optional(),
});

export const adminCreateUserSchema = z.object({
    fullName: z.string().trim().min(2).max(100),
    email: z.string().trim().email().toLowerCase(),
    password: z.string().min(8).max(128),
    profession: z.enum(ALL_ROLES),
    age: z.string().trim().max(10).optional(),
    gender: z.enum(['M', 'F', 'N', 'Other']).optional(),
    city: z.string().trim().max(100).optional(),
    specialization: z.string().trim().max(120).optional(),
    hospital: z.string().trim().max(120).optional(),
    availableSlots: z.array(z.string().regex(/^\d{2}:\d{2}$/)).optional(),
    work: z.string().trim().max(120).optional(),
    dateOfJoining: z.string().trim().max(40).optional(),
});

export const loginSchema = z.object({
    email: z.string().trim().email().toLowerCase(),
    password: z.string().min(1),
});

export const updateProfileSchema = z.object({
    fullName: z.string().trim().min(2).max(100).optional(),
    profileData: z
        .object({
            age: z.string().trim().max(10).optional(),
            gender: z.enum(['M', 'F', 'N', 'Other']).optional(),
            city: z.string().trim().max(100).optional(),
            specialization: z.string().trim().max(120).optional(),
            hospital: z.string().trim().max(120).optional(),
            work: z.string().trim().max(120).optional(),
        })
        .optional(),
});

export const createAppointmentSchema = z.object({
    doctorId: objectIdSchema,
    date: z.string().trim().min(1),
    timeSlot: z.string().regex(/^\d{2}:\d{2}$/, 'timeSlot must be in HH:MM format'),
    notes: z.string().trim().max(500).optional(),
});

export const updateAppointmentSchema = z.object({
    date: z.string().trim().min(1).optional(),
    timeSlot: z.string().regex(/^\d{2}:\d{2}$/, 'timeSlot must be in HH:MM format').optional(),
    status: z.enum(ALL_APPOINTMENT_STATUSES).optional(),
    notes: z.string().trim().max(500).optional(),
});

export const appointmentIdParamSchema = z.object({
    appointmentId: objectIdSchema,
});

export const createPrescriptionSchema = z.object({
    patientId: objectIdSchema,
    appointmentId: objectIdSchema.optional(),
    medicines: z.array(z.string().trim().min(1).max(120)).min(1),
    notes: z.string().trim().max(1000).optional(),
});

export const prescriptionIdParamSchema = z.object({
    id: objectIdSchema,
});

export const patientIdParamSchema = z.object({
    patientId: objectIdSchema,
});

export const paginationQuerySchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    status: z.string().trim().optional(),
    profession: z.string().trim().optional(),
});
