import mongoose from 'mongoose';
import { Appointment } from '../models/appointment.model.js'
import { ApiError } from '../utils/ApiError.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js'

const makeAppointment = asyncHandler(async (req, res) => {
    const { date, status, timeSlot, doctor } = req.body;

    // Validate required fields early
    if (!date || !timeSlot || !doctor) {
        throw new ApiError(400, 'Date, time slot, and doctor are required');
    }

    const dateTime = new Date(date);
    if (isNaN(dateTime)) {
        throw new ApiError(400, 'Invalid date provided');
    }

    const [hours, minutes] = timeSlot.split(':').map(Number);
    if (isNaN(hours) || isNaN(minutes)) {
        throw new ApiError(400, 'Invalid time slot format');
    }

    dateTime.setHours(hours);
    dateTime.setMinutes(minutes);
    dateTime.setSeconds(0);

    if (!req.user) {
        throw new ApiError(401, 'Please log in to book an appointment');
    }

    const patientId = req.user._id;
    const patientName = req.user.fullName;

    const ifBooked = await Appointment.findOne({
        doctor,
        date: new Date(date),
        timeSlot
    });

    if (ifBooked) {
        throw new ApiError(409, "This time slot is already booked for the selected doctor");
    }

    const appointment = await Appointment.create({
        patientId,
        patientName,
        date: new Date(date),
        status: status || 'pending',
        timeSlot,
        doctor,
        confirmationByDoctor: 'pending',
        expiresAt: dateTime, // now guaranteed to be valid
    });

    if (!appointment) {
        throw new ApiError(500, "Failed to create appointment");
    }

    return res
        .status(201)
        .json(new ApiResponse(201, appointment, "Appointment created successfully!"));
});

const removeAppointment = asyncHandler(async (req, res) => {
    const { appointmentId } = req.params;

    if (!appointmentId) {
        throw new ApiError(400, "Appointment ID is required");
    }

    // Check if user is authenticated
    if (!req.user) {
        throw new ApiError(401, 'Please log in to remove appointments');
    }

    // Find appointment and check if user owns it or is the doctor
    const appointment = await Appointment.findById(appointmentId);

    if (!appointment) {
        throw new ApiError(404, "Appointment not found");
    }

    // Check authorization - only patient who booked or the doctor can delete
    const isPatient = appointment.patientId.toString() === req.user._id.toString();
    const isDoctor = appointment.doctor === req.user.fullName && req.user.profession === 'Doctor';
    const isAdmin = req.user.profession === 'Admin';

    if (!isPatient && !isDoctor && !isAdmin) {
        throw new ApiError(403, "You don't have permission to delete this appointment");
    }

    await Appointment.findByIdAndDelete(appointmentId);

    return res
        .status(200)
        .json(new ApiResponse(200, null, "Appointment removed successfully!"))
});

const updateAppointment = asyncHandler(async (req, res) => {
    const { appointmentId } = req.params;
    const { date, timeSlot, status, doctor, confirmationByDoctor } = req.body;

    if (!appointmentId) {
        throw new ApiError(400, "Appointment ID is required");
    }

    if (!date || !timeSlot || !doctor || !confirmationByDoctor ) {
        throw new ApiError(400, "Date, time slot, and doctor are required");
    }

    // Find appointment and check authorization
    const existingAppointment = await Appointment.findById(appointmentId);

    if (!existingAppointment) {
        throw new ApiError(404, "Appointment not found");
    }

    const isPatient = existingAppointment.patientId.toString() === req.user._id.toString();
    const isDoctor = existingAppointment.doctor === req.user.fullName && req.user.profession === 'Doctor';

    if (!isPatient && !isDoctor) {
        throw new ApiError(403, "You don't have permission to update this appointment");
    }

    // Check if new time slot conflicts (if changed)
    if (date !== existingAppointment.date || timeSlot !== existingAppointment.timeSlot || doctor !== existingAppointment.doctor) {
        const conflictingAppointment = await Appointment.findOne({
            doctor,
            date: new Date(date),
            timeSlot,
            confirmationByDoctor,
            _id: { $ne: appointmentId } // Exclude current appointment
        });

        if (conflictingAppointment) {
            throw new ApiError(409, "This time slot is already booked for the selected doctor");
        }
    }

    const appointment = await Appointment.findByIdAndUpdate(
        appointmentId,
        {
            date: new Date(date),
            status: status || 'pending',
            timeSlot,
            doctor,
            confirmationByDoctor
        },
        { new: true }
    );

    return res
        .status(200)
        .json(new ApiResponse(200, appointment, "Appointment updated successfully!"))
});

const getAppointments = asyncHandler(async (req, res) => {
    // Check if user is authenticated
    if (!req.user) {
        throw new ApiError(401, 'Please log in to view appointments');
    }

    const userId = req.user._id;
    const profession = req.user.profession;
    let appointments = [];

    if (profession === 'Doctor') {
        // Find appointments where doctor name matches user's name
        appointments = await Appointment.find({ doctor: req.user.fullName })
            .sort({ date: 1 });
    } else if (profession === 'Patient') {
        // FIXED: Use patientId (ObjectId) instead of patientName for query
        appointments = await Appointment.find({ patientId: userId })
            .sort({ date: 1 });
    } else if (profession === 'Admin') {
        appointments = await Appointment.find()
            .sort({ date: 1 });
    } else {
        throw new ApiError(403, "Only patients and doctors can view appointments");
    }

    return res
        .status(200)
        .json(new ApiResponse(200, appointments, "Appointments retrieved successfully"));
});

export { makeAppointment, removeAppointment, updateAppointment, getAppointments }