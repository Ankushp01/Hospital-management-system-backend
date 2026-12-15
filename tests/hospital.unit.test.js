process.env.NODE_ENV = 'test';

import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import request from 'supertest';

const { app } = await import('../src/app.js');
const { User } = await import('../src/models/user.model.js');
const { Patient } = await import('../src/models/patient.model.js');
const { Doctor } = await import('../src/models/doctor.model.js');
const { Appointment } = await import('../src/models/appointment.model.js');
const { Medicine } = await import('../src/models/medicines.model.js');
const { ROLES, APPOINTMENT_STATUS } = await import('../src/constants/roles.js');

// --- In-memory Mongoose Model Store for isolated unit/HTTP tests ---
class MemoryStore {
    constructor() {
        this.users = new Map();
        this.patients = new Map();
        this.doctors = new Map();
        this.appointments = new Map();
        this.medicines = new Map();
    }

    reset() {
        this.users.clear();
        this.patients.clear();
        this.doctors.clear();
        this.appointments.clear();
        this.medicines.clear();
    }
}

const store = new MemoryStore();

function wrapUserDoc(raw) {
    if (!raw) return null;
    const doc = new User(raw);
    doc.isNew = false;
    doc.unmarkModified('password');
    doc.save = async () => {
        if (doc.isModified('password')) {
            const salt = await bcrypt.genSalt(10);
            doc.password = await bcrypt.hash(doc.password, salt);
        }
        store.users.set(doc._id.toString(), doc.toObject({ getters: false }));
        return doc;
    };
    return doc;
}

function makeQuery(resultPromise) {
    const q = {
        select() {
            return q;
        },
        populate() {
            return q;
        },
        sort() {
            return q;
        },
        skip(n) {
            q._skip = n;
            return q;
        },
        limit(n) {
            q._limit = n;
            return q;
        },
        then(resolve, reject) {
            return resultPromise().then(resolve, reject);
        },
    };
    return q;
}

// Patch Mongoose model methods for isolated HTTP testing
User.findOne = (filter = {}) =>
    makeQuery(async () => {
        for (const u of store.users.values()) {
            if (filter.email && u.email !== filter.email.toLowerCase()) continue;
            if (filter._id && u._id.toString() !== filter._id.toString()) continue;
            return wrapUserDoc(u);
        }
        return null;
    });

User.findById = (id) =>
    makeQuery(async () => {
        const raw = store.users.get(id?.toString());
        return raw ? wrapUserDoc(raw) : null;
    });

User.find = (filter = {}) =>
    makeQuery(async () => {
        const list = Array.from(store.users.values()).filter((u) =>
            filter.profession ? u.profession === filter.profession : true
        );
        return list.map((u) => wrapUserDoc(u));
    });

User.countDocuments = async (filter = {}) =>
    Array.from(store.users.values()).filter((u) =>
        filter.profession ? u.profession === filter.profession : true
    ).length;

User.create = async (data) => {
    for (const u of store.users.values()) {
        if (u.email === data.email.toLowerCase()) {
            const err = new Error('E11000 duplicate key');
            err.code = 11000;
            throw err;
        }
    }
    const doc = new User(data);
    const salt = await bcrypt.genSalt(10);
    doc.password = await bcrypt.hash(data.password, salt);
    doc.unmarkModified('password');
    doc.createdAt = new Date();
    doc.updatedAt = new Date();
    store.users.set(doc._id.toString(), doc.toObject({ getters: false }));
    return wrapUserDoc(store.users.get(doc._id.toString()));
};

User.findByIdAndUpdate = async (id, update) => {
    const raw = store.users.get(id?.toString());
    if (!raw) return null;
    if (update.$set) Object.assign(raw, update.$set);
    store.users.set(raw._id.toString(), raw);
    return wrapUserDoc(raw);
};

Patient.findOne = (filter = {}) =>
    makeQuery(async () => {
        for (const p of store.patients.values()) {
            if (filter.userId && p.userId.toString() !== filter.userId.toString()) continue;
            return { ...p };
        }
        return null;
    });

Patient.findById = (id) =>
    makeQuery(async () => {
        const p = store.patients.get(id?.toString());
        return p ? { ...p } : null;
    });

Patient.create = async (data) => {
    const doc = { _id: new mongoose.Types.ObjectId(), ...data };
    store.patients.set(doc._id.toString(), doc);
    return { ...doc };
};

Doctor.findOne = (filter = {}) =>
    makeQuery(async () => {
        for (const d of store.doctors.values()) {
            if (filter.userId && d.userId.toString() !== filter.userId.toString()) continue;
            return { ...d };
        }
        return null;
    });

Doctor.findById = (id) =>
    makeQuery(async () => {
        const d = store.doctors.get(id?.toString());
        return d ? { ...d } : null;
    });

Doctor.create = async (data) => {
    const doc = {
        _id: new mongoose.Types.ObjectId(),
        availableSlots: ['09:00', '09:30', '10:00', '14:00'],
        ...data,
    };
    store.doctors.set(doc._id.toString(), doc);
    return { ...doc };
};

Appointment.findOne = (filter = {}) =>
    makeQuery(async () => {
        for (const a of store.appointments.values()) {
            if (filter._id?.$ne && a._id.toString() === filter._id.$ne.toString()) continue;
            if (filter.patientId && a.patientId.toString() !== filter.patientId.toString()) continue;
            if (filter.doctorId && a.doctorId.toString() !== filter.doctorId.toString()) continue;
            if (filter.timeSlot && a.timeSlot !== filter.timeSlot) continue;
            if (filter.date && a.date.getTime() !== filter.date.getTime()) continue;
            if (filter.status?.$in && !filter.status.$in.includes(a.status)) continue;
            return { ...a };
        }
        return null;
    });

Appointment.exists = async (filter = {}) => {
    for (const a of store.appointments.values()) {
        if (filter.doctorId && a.doctorId.toString() !== filter.doctorId.toString()) continue;
        if (filter.patientId && a.patientId.toString() !== filter.patientId.toString()) continue;
        return { _id: a._id };
    }
    return null;
};

Appointment.findById = (id) =>
    makeQuery(async () => {
        const raw = store.appointments.get(id?.toString());
        if (!raw) return null;
        return {
            ...raw,
            save: async function () {
                for (const other of store.appointments.values()) {
                    if (
                        other._id.toString() !== this._id.toString() &&
                        other.doctorId.toString() === this.doctorId.toString() &&
                        other.date.getTime() === this.date.getTime() &&
                        other.timeSlot === this.timeSlot &&
                        ['Scheduled', 'Confirmed'].includes(other.status) &&
                        ['Scheduled', 'Confirmed'].includes(this.status)
                    ) {
                        const err = new Error('E11000 duplicate key');
                        err.code = 11000;
                        throw err;
                    }
                }
                store.appointments.set(this._id.toString(), { ...this });
                return this;
            },
        };
    });

Appointment.find = (filter = {}) =>
    makeQuery(async () => {
        return Array.from(store.appointments.values()).filter((a) => {
            if (filter.patientId && a.patientId.toString() !== filter.patientId.toString()) return false;
            if (filter.doctorId && a.doctorId.toString() !== filter.doctorId.toString()) return false;
            if (filter.status && a.status !== filter.status) return false;
            return true;
        });
    });

Appointment.countDocuments = async () => store.appointments.size;

Appointment.create = async (data) => {
    // Enforce partial unique index { doctorId, date, timeSlot } for Scheduled/Confirmed
    for (const a of store.appointments.values()) {
        if (
            a.doctorId.toString() === data.doctorId.toString() &&
            a.date.getTime() === data.date.getTime() &&
            a.timeSlot === data.timeSlot &&
            ['Scheduled', 'Confirmed'].includes(a.status)
        ) {
            const err = new Error('E11000 duplicate key error index: doctorId_1_date_1_timeSlot_1');
            err.code = 11000;
            throw err;
        }
    }
    const doc = {
        _id: new mongoose.Types.ObjectId(),
        createdAt: new Date(),
        updatedAt: new Date(),
        ...data,
    };
    store.appointments.set(doc._id.toString(), doc);
    return { ...doc };
};

Medicine.create = async (data) => {
    const doc = {
        _id: new mongoose.Types.ObjectId(),
        createdAt: new Date(),
        updatedAt: new Date(),
        ...data,
    };
    store.medicines.set(doc._id.toString(), doc);
    return { ...doc };
};

Medicine.findById = (id) =>
    makeQuery(async () => {
        const m = store.medicines.get(id?.toString());
        return m ? { ...m } : null;
    });

Medicine.find = (filter = {}) =>
    makeQuery(async () => {
        return Array.from(store.medicines.values()).filter((m) => {
            if (filter.patientId && m.patientId.toString() !== filter.patientId.toString()) return false;
            if (filter.doctorId && m.doctorId.toString() !== filter.doctorId.toString()) return false;
            return true;
        });
    });

Medicine.countDocuments = async () => store.medicines.size;
Medicine.findByIdAndDelete = async (id) => {
    const m = store.medicines.get(id?.toString());
    store.medicines.delete(id?.toString());
    return m || null;
};

// --- Helpers ---
function extractCookie(res, name) {
    const cookies = res.headers['set-cookie'] || [];
    const match = cookies.find((c) => c.startsWith(`${name}=`));
    if (!match) return null;
    return match.split(';')[0];
}

// =========================================================================
// TEST CASES
// =========================================================================

test('1. Schema Integrity: Appointment has partial unique slot index and NO TTL expiresAt index', () => {
    const indexes = Appointment.schema.indexes();
    const hasTtl = indexes.some(([keys, opts]) => keys.expiresAt !== undefined || opts.expireAfterSeconds !== undefined);
    assert.equal(hasTtl, false, 'Appointment schema must NOT define a TTL index');

    const hasSlotUnique = indexes.some(
        ([keys, opts]) => keys.doctorId === 1 && keys.date === 1 && keys.timeSlot === 1 && opts.unique === true
    );
    assert.equal(hasSlotUnique, true, 'Appointment schema must enforce partial unique slot index');
});

test('2. Auth Security: Public registration forces Patient role, hashes password, and strips secrets from DTO', async () => {
    store.reset();

    const res = await request(app).post('/api/v1/auth/register').send({
        fullName: 'Alice Patient',
        email: 'alice@example.com',
        password: 'StrongPassword123!',
        profession: 'Admin', // Attempted privilege escalation must be ignored
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.data.user.profession, ROLES.PATIENT);
    assert.equal(res.body.data.user.password, undefined);
    assert.equal(res.body.data.user.refreshTokenHash, undefined);
    assert.ok(res.body.data.accessToken);
    assert.ok(extractCookie(res, 'refreshToken'));

    const storedUser = Array.from(store.users.values())[0];
    assert.notEqual(storedUser.password, 'StrongPassword123!');
    assert.ok(await bcrypt.compare('StrongPassword123!', storedUser.password));
});

test('3. Auth Security: Public Admin registration route is removed (404)', async () => {
    const res = await request(app).post('/api/v1/auth/register/admin').send({
        fullName: 'Evil Admin',
        email: 'evil@example.com',
        password: 'Password123!',
    });
    assert.equal(res.status, 404);
});

test('4. Auth Security: Refresh token rotation and reuse detection revokes session', async () => {
    store.reset();

    const regRes = await request(app).post('/api/v1/auth/register').send({
        fullName: 'Bob Patient',
        email: 'bob@example.com',
        password: 'StrongPassword123!',
    });

    const firstCookie = extractCookie(regRes, 'refreshToken');
    assert.ok(firstCookie);

    // Valid refresh rotates token
    const refreshRes = await request(app)
        .post('/api/v1/auth/refresh')
        .set('Cookie', firstCookie);
    assert.equal(refreshRes.status, 200);
    assert.ok(refreshRes.body.data.accessToken);

    const secondCookie = extractCookie(refreshRes, 'refreshToken');
    assert.ok(secondCookie);
    assert.notEqual(secondCookie, firstCookie);

    // Reusing first (already rotated) refresh token must fail AND revoke active session
    const reuseRes = await request(app)
        .post('/api/v1/auth/refresh')
        .set('Cookie', firstCookie);
    assert.equal(reuseRes.status, 401);

    // Second token is now also revoked because reuse was detected
    const postRevokeRes = await request(app)
        .post('/api/v1/auth/refresh')
        .set('Cookie', secondCookie);
    assert.equal(postRevokeRes.status, 401);
});

test('5. RBAC & Data Exposure: Patient cannot list all users; Admin receives sanitized DTOs', async () => {
    store.reset();

    const patRes = await request(app).post('/api/v1/auth/register').send({
        fullName: 'Patient One',
        email: 'p1@example.com',
        password: 'StrongPassword123!',
    });
    const patToken = patRes.body.data.accessToken;

    const deniedRes = await request(app)
        .get('/api/v1/user')
        .set('Authorization', `Bearer ${patToken}`);
    assert.equal(deniedRes.status, 403);

    const adminUser = await User.create({
        fullName: 'Sys Admin',
        email: 'admin@example.com',
        password: 'AdminPassword123!',
        profession: ROLES.ADMIN,
    });
    const adminToken = adminUser.generateAccessToken();

    const okRes = await request(app)
        .get('/api/v1/user')
        .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(okRes.status, 200);
    assert.equal(okRes.body.data.items.length, 2);
    for (const u of okRes.body.data.items) {
        assert.equal(u.password, undefined);
        assert.equal(u.refreshTokenHash, undefined);
    }
});

test('6. Appointments: Past date rejection, concurrent double-booking prevention (409), and cancellation retention', async () => {
    store.reset();

    const docUser = await User.create({
        fullName: 'Dr. Strange',
        email: 'doc@example.com',
        password: 'DocPassword123!',
        profession: ROLES.DOCTOR,
    });
    const doctor = await Doctor.create({
        userId: docUser._id,
        fullName: 'Dr. Strange',
        specialization: 'Neurology',
        availableSlots: ['10:00', '14:00'],
    });

    const p1Res = await request(app).post('/api/v1/auth/register').send({
        fullName: 'Patient A',
        email: 'pa@example.com',
        password: 'StrongPassword123!',
    });
    const p2Res = await request(app).post('/api/v1/auth/register').send({
        fullName: 'Patient B',
        email: 'pb@example.com',
        password: 'StrongPassword123!',
    });

    const p1Token = p1Res.body.data.accessToken;
    const p2Token = p2Res.body.data.accessToken;

    // Past date rejected
    const pastRes = await request(app)
        .post('/api/v1/appointment')
        .set('Authorization', `Bearer ${p1Token}`)
        .send({ doctorId: doctor._id.toString(), date: '2020-01-01', timeSlot: '10:00' });
    assert.equal(pastRes.status, 400);

    // Concurrent booking for same doctor/date/slot
    const futureDate = new Date(Date.now() + 5 * 86400000).toISOString().split('T')[0];
    const [book1, book2] = await Promise.all([
        request(app)
            .post('/api/v1/appointment')
            .set('Authorization', `Bearer ${p1Token}`)
            .send({ doctorId: doctor._id.toString(), date: futureDate, timeSlot: '10:00' }),
        request(app)
            .post('/api/v1/appointment')
            .set('Authorization', `Bearer ${p2Token}`)
            .send({ doctorId: doctor._id.toString(), date: futureDate, timeSlot: '10:00' }),
    ]);

    const statuses = [book1.status, book2.status].sort((a, b) => a - b);
    assert.deepEqual(statuses, [201, 409]);

    const createdId = book1.status === 201 ? book1.body.data._id : book2.body.data._id;

    // Cross-user cancellation blocked (403)
    const otherToken = book1.status === 201 ? p2Token : p1Token;
    const forbiddenCancel = await request(app)
        .delete(`/api/v1/appointment/${createdId}`)
        .set('Authorization', `Bearer ${otherToken}`);
    assert.equal(forbiddenCancel.status, 403);

    // Owner cancellation transitions to Cancelled while preserving record
    const ownerToken = book1.status === 201 ? p1Token : p2Token;
    const cancelRes = await request(app)
        .delete(`/api/v1/appointment/${createdId}`)
        .set('Authorization', `Bearer ${ownerToken}`);
    assert.equal(cancelRes.status, 200);
    assert.equal(cancelRes.body.data.status, APPOINTMENT_STATUS.CANCELLED);
    assert.equal(store.appointments.size, 1, 'Cancelled appointment record must be preserved');
});

test('7. Prescriptions: Unauthenticated blocked, Doctor relationship enforced, Patient ownership enforced', async () => {
    store.reset();

    // Unauthenticated rejected
    const unauthRes = await request(app).get('/api/v1/prescription');
    assert.equal(unauthRes.status, 401);

    const docUser = await User.create({
        fullName: 'Dr. House',
        email: 'house@example.com',
        password: 'DocPassword123!',
        profession: ROLES.DOCTOR,
    });
    const doctor = await Doctor.create({
        userId: docUser._id,
        fullName: 'Dr. House',
        specialization: 'Diagnostics',
    });
    const docToken = docUser.generateAccessToken();

    const p1Res = await request(app).post('/api/v1/auth/register').send({
        fullName: 'Patient X',
        email: 'px@example.com',
        password: 'StrongPassword123!',
    });
    const p1Token = p1Res.body.data.accessToken;
    const p1ProfileId = p1Res.body.data.user.profile._id;

    const p2Res = await request(app).post('/api/v1/auth/register').send({
        fullName: 'Patient Y',
        email: 'py@example.com',
        password: 'StrongPassword123!',
    });
    const p2Token = p2Res.body.data.accessToken;

    // Doctor cannot prescribe for Patient X without an appointment relationship
    const noRelRes = await request(app)
        .post('/api/v1/prescription')
        .set('Authorization', `Bearer ${docToken}`)
        .send({ patientId: p1ProfileId, medicines: ['Paracetamol'] });
    assert.equal(noRelRes.status, 403);

    // Create appointment relationship
    const futureDate = new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0];
    await request(app)
        .post('/api/v1/appointment')
        .set('Authorization', `Bearer ${p1Token}`)
        .send({ doctorId: doctor._id.toString(), date: futureDate, timeSlot: '10:00' });

    // Now Doctor can prescribe
    const createRes = await request(app)
        .post('/api/v1/prescription')
        .set('Authorization', `Bearer ${docToken}`)
        .send({ patientId: p1ProfileId, medicines: ['Paracetamol', 'Cetirizine'] });
    assert.equal(createRes.status, 201);

    // Patient Y cannot view Patient X's prescriptions
    const crossRead = await request(app)
        .get(`/api/v1/prescription/${p1ProfileId}`)
        .set('Authorization', `Bearer ${p2Token}`);
    assert.equal(crossRead.status, 403);

    // Patient X can view their own prescriptions
    const ownRead = await request(app)
        .get('/api/v1/prescription')
        .set('Authorization', `Bearer ${p1Token}`);
    assert.equal(ownRead.status, 200);
    assert.equal(ownRead.body.data.length, 1);
});

test('8. File Upload & CSRF Security: Rejects spoofed image magic bytes and unauthorized CORS origins', async () => {
    const fs = await import('fs');
    const os = await import('os');
    const path = await import('path');
    const { hasValidImageSignature } = await import('../src/middlewares/multer.middleware.js');

    const fakeJpg = path.join(os.tmpdir(), `fake_${Date.now()}.jpg`);
    fs.writeFileSync(fakeJpg, Buffer.from('<script>alert(1)</script>'));
    assert.equal(hasValidImageSignature(fakeJpg), false);
    fs.unlinkSync(fakeJpg);

    const realJpg = path.join(os.tmpdir(), `real_${Date.now()}.jpg`);
    fs.writeFileSync(realJpg, Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00]));
    assert.equal(hasValidImageSignature(realJpg), true);
    fs.unlinkSync(realJpg);

    const csrfRes = await request(app)
        .post('/api/v1/auth/refresh')
        .set('Origin', 'https://evil-attacker.example');
    assert.equal(csrfRes.status, 403);
});

test('9. CORS Preflight: Allows X-Requested-With, Content-Type, Authorization with credentials for allowed origin', async () => {
    const preflightRes = await request(app)
        .options('/api/v1/auth/refresh')
        .set('Origin', 'http://localhost:5173')
        .set('Access-Control-Request-Method', 'POST')
        .set('Access-Control-Request-Headers', 'content-type, authorization, x-requested-with');

    assert.equal(preflightRes.status, 204);
    assert.equal(preflightRes.headers['access-control-allow-origin'], 'http://localhost:5173');
    assert.equal(preflightRes.headers['access-control-allow-credentials'], 'true');
    const allowHeaders = (preflightRes.headers['access-control-allow-headers'] || '').toLowerCase();
    assert.ok(allowHeaders.includes('x-requested-with'));
    assert.ok(allowHeaders.includes('content-type'));
    assert.ok(allowHeaders.includes('authorization'));
});
