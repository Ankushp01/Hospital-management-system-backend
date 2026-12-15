process.env.NODE_ENV = 'test';

import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { Appointment } from '../src/models/appointment.model.js';

const TEST_MONGO_URI = process.env.TEST_MONGO_URI;

test('Live MongoDB Integration Suite (Hospital)', async (t) => {
    if (!TEST_MONGO_URI) {
        t.skip(
            'Skipping live MongoDB integration tests: TEST_MONGO_URI is not set. Unit/HTTP tests in hospital.unit.test.js cover auth, RBAC, concurrency, and lifecycle logic.'
        );
        return;
    }

    try {
        await mongoose.connect(TEST_MONGO_URI, { serverSelectionTimeoutMS: 2000 });
    } catch (err) {
        t.skip(`Skipping live MongoDB integration tests: ${err.message}`);
        return;
    }

    await Appointment.syncIndexes();

    await t.test('Concurrent bookings on real MongoDB enforce partial unique slot index', async () => {
        const doctorId = new mongoose.Types.ObjectId();
        const p1 = new mongoose.Types.ObjectId();
        const p2 = new mongoose.Types.ObjectId();
        const futureDate = new Date(Date.UTC(2030, 0, 15));

        const results = await Promise.allSettled([
            Appointment.create({
                patientId: p1,
                patientName: 'Live Patient 1',
                doctorId,
                doctorName: 'Live Doctor',
                date: futureDate,
                timeSlot: '10:00',
                status: 'Scheduled',
            }),
            Appointment.create({
                patientId: p2,
                patientName: 'Live Patient 2',
                doctorId,
                doctorName: 'Live Doctor',
                date: futureDate,
                timeSlot: '10:00',
                status: 'Scheduled',
            }),
        ]);

        const fulfilled = results.filter((r) => r.status === 'fulfilled');
        const rejected = results.filter((r) => r.status === 'rejected');

        assert.equal(fulfilled.length, 1);
        assert.equal(rejected.length, 1);
        assert.equal(rejected[0].reason.code, 11000);

        await Appointment.deleteMany({ doctorId });
    });

    await mongoose.disconnect();
});
