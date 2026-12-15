import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import * as appointmentService from '../services/appointment.service.js';

export const makeAppointment = asyncHandler(async (req, res) => {
    const appointment = await appointmentService.createAppointment({
        user: req.user,
        ...req.body,
    });

    return res
        .status(201)
        .json(new ApiResponse(201, appointment, 'Appointment scheduled successfully'));
});

export const getAppointments = asyncHandler(async (req, res) => {
    const { page, limit, status } = req.validatedQuery || {};
    const result = await appointmentService.listAppointments({
        user: req.user,
        page,
        limit,
        status,
    });

    return res
        .status(200)
        .json(new ApiResponse(200, result.items, 'Appointments retrieved successfully', result.pagination));
});

export const updateAppointment = asyncHandler(async (req, res) => {
    const { appointmentId } = req.validatedParams || req.params;
    const appointment = await appointmentService.updateAppointment({
        user: req.user,
        appointmentId,
        updates: req.body,
    });

    return res
        .status(200)
        .json(new ApiResponse(200, appointment, 'Appointment updated successfully'));
});

export const removeAppointment = asyncHandler(async (req, res) => {
    const { appointmentId } = req.validatedParams || req.params;
    const appointment = await appointmentService.cancelAppointment({
        user: req.user,
        appointmentId,
    });

    return res
        .status(200)
        .json(new ApiResponse(200, appointment, 'Appointment cancelled successfully'));
});
