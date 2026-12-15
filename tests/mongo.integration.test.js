process.env.NODE_ENV = 'test';

import 'dotenv/config';
import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';

const { app } = await import('../src/app.js');
const { User } = await import('../src/models/user.model.js');
const { Patient } = await import('../src/models/patient.model.js');
const { Doctor } = await import('../src/models/doctor.model.js');
const { Staff } = await import('../src/models/staff.model.js');
const { Appointment } = await import('../src/models/appointment.model.js');
const { Medicine } = await import('../src/models/medicines.model.js');
const { ROLES, APPOINTMENT_STATUS } = await import('../src/constants/roles.js');

const TEST_MONGO_URI = process.env.TEST_MONGO_URI?.trim();
const REQUIRED_TEST_DB = 'hospital_management_test';

function extractCookie(res, name) {
    const cookies = res.headers['set-cookie'] || [];
    const match = cookies.find((c) => c.startsWith(`${name}=`));
    return match ? match.split(';')[0] : null;
}

test('Real MongoDB Atlas Integration & End-to-End Workflow Suite', async (t) => {
    if (!TEST_MONGO_URI) {
        t.skip('Skipping Atlas integration tests: TEST_MONGO_URI is not configured.');
        return;
    }

    try {
        await mongoose.connect(TEST_MONGO_URI, { serverSelectionTimeoutMS: 10000 });
    } catch (err) {
        t.skip(`Skipping Atlas integration tests: Connection failed (${err.message}).`);
        return;
    }

    // Safety guard: strictly refuse to run destructive test cleanup on any DB other than hospital_management_test
    const connectedDbName = mongoose.connection.name;
    if (connectedDbName !== REQUIRED_TEST_DB) {
        await mongoose.disconnect();
        throw new Error(
            `SAFETY ABORT: Integration tests must target "${REQUIRED_TEST_DB}", not "${connectedDbName}".`
        );
    }

    // Ensure clean state & initialize all schema indexes on Atlas test DB
    await Promise.all([
        User.deleteMany({}),
        Patient.deleteMany({}),
        Doctor.deleteMany({}),
        Staff.deleteMany({}),
        Appointment.deleteMany({}),
        Medicine.deleteMany({}),
    ]);

    await Promise.all([
        User.createIndexes(),
        Patient.createIndexes(),
        Doctor.createIndexes(),
        Staff.createIndexes(),
        Appointment.createIndexes(),
        Medicine.createIndexes(),
    ]);

    try {
        await t.test('1. Real Atlas indexes verified (no TTL on appointments, partial unique slot index active)', async () => {
            const apptIndexes = await Appointment.collection.indexes();
            const hasTtl = apptIndexes.some((i) => i.expireAfterSeconds !== undefined);
            assert.equal(hasTtl, false, 'appointments collection must NOT have a TTL index');

            const hasPartialUnique = apptIndexes.some(
                (i) =>
                    i.key?.doctorId === 1 &&
                    i.key?.date === 1 &&
                    i.key?.timeSlot === 1 &&
                    i.unique === true &&
                    Boolean(i.partialFilterExpression)
            );
            assert.equal(hasPartialUnique, true, 'Partial unique slot index must be active on Atlas');

            const userIndexes = await User.collection.indexes();
            assert.equal(
                userIndexes.some((i) => i.key?.email === 1 && i.unique === true),
                true,
                'User email unique index must be active on Atlas'
            );
        });

        await t.test('2. Full E2E Workflows: Admin provisioning, Patient booking, Concurrency, Prescriptions, Refresh & Cancel', async () => {
            // Seed Admin directly in test DB and log in via HTTP
            await User.create({
                fullName: 'Test Admin',
                email: 'admin.test@hospital.local',
                password: 'AdminPassword123!',
                profession: ROLES.ADMIN,
            });

            const adminLogin = await request(app).post('/api/v1/auth/login').send({
                email: 'admin.test@hospital.local',
                password: 'AdminPassword123!',
            });
            assert.equal(adminLogin.status, 200);
            const adminToken = adminLogin.body.data.accessToken;

            // Admin creates Doctor and Staff
            const docCreate = await request(app)
                .post('/api/v1/user')
                .set('Authorization', `Bearer ${adminToken}`)
                .send({
                    fullName: 'Dr. Atlas',
                    email: 'doctor.atlas@hospital.local',
                    password: 'DocPassword123!',
                    profession: ROLES.DOCTOR,
                    specialization: 'Cardiology',
                    availableSlots: ['10:00', '11:00'],
                });
            assert.equal(docCreate.status, 201);
            const doctorId = docCreate.body.data.profile._id;

            const staffCreate = await request(app)
                .post('/api/v1/user')
                .set('Authorization', `Bearer ${adminToken}`)
                .send({
                    fullName: 'Staff Atlas',
                    email: 'staff.atlas@hospital.local',
                    password: 'StaffPassword123!',
                    profession: ROLES.STAFF,
                    work: 'Front Desk',
                });
            assert.equal(staffCreate.status, 201);

            // Patient 1 & Patient 2 register
            const p1Reg = await request(app).post('/api/v1/auth/register').send({
                fullName: 'Patient One',
                email: 'p1.atlas@hospital.local',
                password: 'PatientPassword123!',
            });
            assert.equal(p1Reg.status, 201);
            const p1Token = p1Reg.body.data.accessToken;
            const p1ProfileId = p1Reg.body.data.user.profile._id;

            const p2Reg = await request(app).post('/api/v1/auth/register').send({
                fullName: 'Patient Two',
                email: 'p2.atlas@hospital.local',
                password: 'PatientPassword123!',
            });
            assert.equal(p2Reg.status, 201);
            const p2Token = p2Reg.body.data.accessToken;

            // Concurrent appointment booking against real MongoDB Atlas partial unique index
            const futureDate = new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0];
            const [b1, b2] = await Promise.all([
                request(app)
                    .post('/api/v1/appointment')
                    .set('Authorization', `Bearer ${p1Token}`)
                    .send({ doctorId, date: futureDate, timeSlot: '10:00' }),
                request(app)
                    .post('/api/v1/appointment')
                    .set('Authorization', `Bearer ${p2Token}`)
                    .send({ doctorId, date: futureDate, timeSlot: '10:00' }),
            ]);
            assert.deepEqual([b1.status, b2.status].sort((a, b) => a - b), [201, 409]);

            const bookedByP1 = b1.status === 201;
            const winnerToken = bookedByP1 ? p1Token : p2Token;
            const loserToken = bookedByP1 ? p2Token : p1Token;
            const winnerPatientId = bookedByP1 ? p1ProfileId : p2Reg.body.data.user.profile._id;
            const appointmentId = bookedByP1 ? b1.body.data._id : b2.body.data._id;

            // Doctor logs in and views assigned appointment
            const docLogin = await request(app).post('/api/v1/auth/login').send({
                email: 'doctor.atlas@hospital.local',
                password: 'DocPassword123!',
            });
            assert.equal(docLogin.status, 200);
            const docToken = docLogin.body.data.accessToken;

            const docAppts = await request(app)
                .get('/api/v1/appointment')
                .set('Authorization', `Bearer ${docToken}`);
            assert.equal(docAppts.status, 200);
            assert.equal(docAppts.body.data.length, 1);

            // Doctor creates prescription for assigned patient
            const rxCreate = await request(app)
                .post('/api/v1/prescription')
                .set('Authorization', `Bearer ${docToken}`)
                .send({
                    patientId: winnerPatientId,
                    appointmentId,
                    medicines: ['Paracetamol', 'Cetirizine'],
                });
            assert.equal(rxCreate.status, 201);

            // Assigned patient views own prescription; other patient is rejected (403)
            const ownRx = await request(app)
                .get('/api/v1/prescription')
                .set('Authorization', `Bearer ${winnerToken}`);
            assert.equal(ownRx.status, 200);
            assert.equal(ownRx.body.data.length, 1);

            const crossRx = await request(app)
                .get(`/api/v1/prescription/${winnerPatientId}`)
                .set('Authorization', `Bearer ${loserToken}`);
            assert.equal(crossRx.status, 403);

            // Appointment rescheduling & cancellation (history retention verified in Atlas)
            const reschedRes = await request(app)
                .patch(`/api/v1/appointment/${appointmentId}`)
                .set('Authorization', `Bearer ${winnerToken}`)
                .send({ timeSlot: '11:00' });
            assert.equal(reschedRes.status, 200);
            assert.equal(reschedRes.body.data.timeSlot, '11:00');

            const cancelRes = await request(app)
                .delete(`/api/v1/appointment/${appointmentId}`)
                .set('Authorization', `Bearer ${winnerToken}`);
            assert.equal(cancelRes.status, 200);
            assert.equal(cancelRes.body.data.status, APPOINTMENT_STATUS.CANCELLED);

            const persistedAppt = await Appointment.findById(appointmentId);
            assert.ok(persistedAppt, 'Cancelled appointment must remain in Atlas');
            assert.equal(persistedAppt.status, APPOINTMENT_STATUS.CANCELLED);

            // Refresh token rotation & logout
            const p1Login = await request(app).post('/api/v1/auth/login').send({
                email: 'p1.atlas@hospital.local',
                password: 'PatientPassword123!',
            });
            const cookie1 = extractCookie(p1Login, 'refreshToken');
            assert.ok(cookie1);

            const ref1 = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookie1);
            assert.equal(ref1.status, 200);
            const cookie2 = extractCookie(ref1, 'refreshToken');
            const rotatedAccess = ref1.body.data.accessToken;

            const logoutRes = await request(app)
                .post('/api/v1/auth/logout')
                .set('Authorization', `Bearer ${rotatedAccess}`)
                .set('Cookie', cookie2);
            assert.equal(logoutRes.status, 200);

            const postLogoutRefresh = await request(app)
                .post('/api/v1/auth/refresh')
                .set('Cookie', cookie2);
            assert.equal(postLogoutRefresh.status, 401);
        });
    } finally {
        await Promise.all([
            User.deleteMany({}),
            Patient.deleteMany({}),
            Doctor.deleteMany({}),
            Staff.deleteMany({}),
            Appointment.deleteMany({}),
            Medicine.deleteMany({}),
        ]);
        await mongoose.disconnect();
    }
});
