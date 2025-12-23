import { Medicine } from '../models/medicines.model.js'
import { Doctor } from '../models/doctor.model.js'
import { Patient } from '../models/patient.model.js'
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js'
import mongoose from 'mongoose';

const prescriptionByDoctor = asyncHandler(async (req, res) => {
    const { doctorName, patientName, medicines } = req.body;

    const doctor = await Doctor.findOne({ fullName: doctorName });
    const patient = await Patient.findOne({ fullName: patientName });

    if (!doctor || !patient || !medicines) {
        throw new ApiError(400, 'Doctor, Patient, or Medicine data is missing');
    }

    const prescription = await Medicine.create({
        doctor: doctor._id,
        patient: patient._id,
        medicines
    });

    return res
        .status(201)
        .json(new ApiResponse(201, prescription, 'Prescription successfully created'));
});

const viewPrescription = asyncHandler(async (req, res) => {
    const { patientName } = req.params;
    console.log("Incoming prescription data:", req.body, req.params);
    if (!patientName) {
        throw new ApiError(400, 'Patient name is required');
    }
    const patient = await Patient.findOne({ fullName: patientName });
    if (!patient) {
        throw new ApiError(404, 'Patient not found');
    }
    const prescription = await Medicine.find({ patient: patient._id })
        .populate('doctor', 'fullName')
        .populate('patient', 'fullName');
    if (!prescription || prescription.length === 0) {
        throw new ApiError(404, 'No prescription found for this patient');
    }
    return res.status(200).json(prescription);
});

const removePrescription = asyncHandler(async (req, res) => {
    const { id } = req.body;

    if (!id) {
        throw new ApiError(400, 'Prescription ID is required');
    }

    const prescription = await Medicine.findByIdAndDelete(id);

    if (!prescription) {
        throw new ApiError(404, 'Prescription not found');
    }

    return res
        .status(200)
        .json(new ApiResponse(200, prescription, 'Prescription removed successfully'));
});


export { prescriptionByDoctor, viewPrescription, removePrescription }