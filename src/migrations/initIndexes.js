/**
 * Explicit Database Index Initialization Script
 *
 * Uses Mongoose Model.createIndexes() (idempotent, non-destructive) to ensure
 * all required unique, partial unique, and query indexes exist on MongoDB Atlas.
 *
 * Usage:
 *   npm run db:indexes
 */

import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../config/database.js';
import { User } from '../models/user.model.js';
import { Patient } from '../models/patient.model.js';
import { Doctor } from '../models/doctor.model.js';
import { Staff } from '../models/staff.model.js';
import { Appointment } from '../models/appointment.model.js';
import { Medicine } from '../models/medicines.model.js';

const MODELS = [
    { name: 'User', model: User },
    { name: 'Patient', model: Patient },
    { name: 'Doctor', model: Doctor },
    { name: 'Staff', model: Staff },
    { name: 'Appointment', model: Appointment },
    { name: 'Medicine', model: Medicine },
];

async function initIndexes() {
    await connectDB();
    console.log(`[DB:INDEXES] Connected to database: ${mongoose.connection.name}`);

    for (const { name, model } of MODELS) {
        await model.createIndexes();
        const indexes = await model.collection.indexes();
        const indexNames = indexes.map((i) => i.name);
        console.log(`[DB:INDEXES] ${name} (${model.collection.collectionName}): ${indexNames.join(', ')}`);

        if (name === 'Appointment') {
            const hasTtl = indexes.some((i) => i.expireAfterSeconds !== undefined);
            if (hasTtl) {
                throw new Error('Unexpected TTL index detected on appointments collection!');
            }
        }
    }

    console.log('[DB:INDEXES] All schema indexes initialized and verified successfully.');
    await disconnectDB();
}

initIndexes().catch(async (err) => {
    console.error('[DB:INDEXES] Failed:', err.message);
    await disconnectDB().catch(() => {});
    process.exit(1);
});
