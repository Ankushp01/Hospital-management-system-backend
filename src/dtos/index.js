export function toUserDTO(user, profile = null) {
    if (!user) return null;
    const dto = {
        _id: user._id.toString(),
        fullName: user.fullName,
        email: user.email,
        profession: user.profession,
        avatar: user.avatar || null,
        isActive: user.isActive ?? true,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
    };

    if (profile) {
        dto.profile = {
            _id: profile._id.toString(),
            ...(profile.age !== undefined ? { age: profile.age } : {}),
            ...(profile.gender !== undefined ? { gender: profile.gender } : {}),
            ...(profile.city !== undefined ? { city: profile.city } : {}),
            ...(profile.specialization !== undefined ? { specialization: profile.specialization } : {}),
            ...(profile.hospital !== undefined ? { hospital: profile.hospital } : {}),
            ...(profile.work !== undefined ? { work: profile.work } : {}),
            ...(profile.dateOfJoining !== undefined ? { dateOfJoining: profile.dateOfJoining } : {}),
            ...(profile.availableSlots !== undefined ? { availableSlots: profile.availableSlots } : {}),
        };
    }

    return dto;
}

export function toDoctorDTO(doctor) {
    if (!doctor) return null;
    return {
        _id: doctor._id.toString(),
        userId: doctor.userId ? doctor.userId.toString() : null,
        fullName: doctor.fullName,
        specialization: doctor.specialization,
        city: doctor.city || null,
        hospital: doctor.hospital || null,
        availableSlots: doctor.availableSlots || [],
        avatar: doctor.userId?.avatar || null,
    };
}

export function toPatientDTO(patient) {
    if (!patient) return null;
    return {
        _id: patient._id.toString(),
        userId: patient.userId ? patient.userId.toString() : null,
        fullName: patient.fullName,
        age: patient.age || null,
        gender: patient.gender || null,
    };
}

export function toAppointmentDTO(appointment) {
    if (!appointment) return null;

    const patientObj =
        appointment.patientId && typeof appointment.patientId === 'object' && appointment.patientId.fullName
            ? {
                  _id: appointment.patientId._id.toString(),
                  fullName: appointment.patientId.fullName,
              }
            : null;

    const doctorObj =
        appointment.doctorId && typeof appointment.doctorId === 'object' && appointment.doctorId.fullName
            ? {
                  _id: appointment.doctorId._id.toString(),
                  fullName: appointment.doctorId.fullName,
                  specialization: appointment.doctorId.specialization || null,
              }
            : null;

    return {
        _id: appointment._id.toString(),
        patientId: patientObj ? patientObj._id : appointment.patientId?.toString(),
        patientName: patientObj ? patientObj.fullName : appointment.patientName,
        doctorId: doctorObj ? doctorObj._id : appointment.doctorId?.toString(),
        doctorName: doctorObj ? doctorObj.fullName : appointment.doctorName || null,
        doctorSpecialization: doctorObj ? doctorObj.specialization : null,
        date: appointment.date,
        timeSlot: appointment.timeSlot,
        status: appointment.status,
        notes: appointment.notes || null,
        createdAt: appointment.createdAt,
        updatedAt: appointment.updatedAt,
    };
}

export function toPrescriptionDTO(prescription) {
    if (!prescription) return null;

    const doctorObj =
        prescription.doctorId && typeof prescription.doctorId === 'object' && prescription.doctorId.fullName
            ? {
                  _id: prescription.doctorId._id.toString(),
                  fullName: prescription.doctorId.fullName,
                  specialization: prescription.doctorId.specialization || null,
              }
            : null;

    const patientObj =
        prescription.patientId && typeof prescription.patientId === 'object' && prescription.patientId.fullName
            ? {
                  _id: prescription.patientId._id.toString(),
                  fullName: prescription.patientId.fullName,
              }
            : null;

    return {
        _id: prescription._id.toString(),
        doctor: doctorObj || { _id: prescription.doctorId?.toString() },
        patient: patientObj || { _id: prescription.patientId?.toString() },
        appointmentId: prescription.appointmentId ? prescription.appointmentId.toString() : null,
        medicines: prescription.medicines || [],
        notes: prescription.notes || null,
        createdAt: prescription.createdAt,
        updatedAt: prescription.updatedAt,
    };
}
