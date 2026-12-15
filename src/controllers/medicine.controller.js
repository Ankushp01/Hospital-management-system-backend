import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import * as prescriptionService from '../services/prescription.service.js';

export const prescriptionByDoctor = asyncHandler(async (req, res) => {
    const prescription = await prescriptionService.createPrescription({
        user: req.user,
        ...req.body,
    });

    return res
        .status(201)
        .json(new ApiResponse(201, prescription, 'Prescription created successfully'));
});

export const viewPrescriptions = asyncHandler(async (req, res) => {
    const patientIdParam = req.validatedParams?.patientId || null;
    const { page, limit } = req.validatedQuery || {};
    const result = await prescriptionService.listPrescriptions({
        user: req.user,
        patientIdParam,
        page,
        limit,
    });

    return res
        .status(200)
        .json(new ApiResponse(200, result.items, 'Prescriptions retrieved successfully', result.pagination));
});

export const removePrescription = asyncHandler(async (req, res) => {
    const prescriptionId = req.validatedParams?.id || req.params.id;
    const result = await prescriptionService.deletePrescription({
        user: req.user,
        prescriptionId,
    });

    return res
        .status(200)
        .json(new ApiResponse(200, result, 'Prescription removed successfully'));
});
