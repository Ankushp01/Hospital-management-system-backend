export const ROLES = Object.freeze({
    ADMIN: 'Admin',
    DOCTOR: 'Doctor',
    PATIENT: 'Patient',
    STAFF: 'Staff',
});

export const ALL_ROLES = Object.freeze(Object.values(ROLES));

export const APPOINTMENT_STATUS = Object.freeze({
    SCHEDULED: 'Scheduled',
    CONFIRMED: 'Confirmed',
    COMPLETED: 'Completed',
    CANCELLED: 'Cancelled',
    NO_SHOW: 'No-show',
});

export const ALL_APPOINTMENT_STATUSES = Object.freeze(Object.values(APPOINTMENT_STATUS));

export const ACTIVE_APPOINTMENT_STATUSES = Object.freeze([
    APPOINTMENT_STATUS.SCHEDULED,
    APPOINTMENT_STATUS.CONFIRMED,
]);

export const VALID_APPOINTMENT_TRANSITIONS = Object.freeze({
    [APPOINTMENT_STATUS.SCHEDULED]: [
        APPOINTMENT_STATUS.CONFIRMED,
        APPOINTMENT_STATUS.CANCELLED,
    ],
    [APPOINTMENT_STATUS.CONFIRMED]: [
        APPOINTMENT_STATUS.COMPLETED,
        APPOINTMENT_STATUS.CANCELLED,
        APPOINTMENT_STATUS.NO_SHOW,
    ],
    [APPOINTMENT_STATUS.COMPLETED]: [],
    [APPOINTMENT_STATUS.CANCELLED]: [],
    [APPOINTMENT_STATUS.NO_SHOW]: [],
});
