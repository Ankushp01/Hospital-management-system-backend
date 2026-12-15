/**
 * Safe Migration: Remove legacy TTL index on `appointments.expiresAt`
 *
 * Usage:
 *   node src/migrations/removeAppointmentTtl.js --dry-run
 *   node src/migrations/removeAppointmentTtl.js --execute
 */

import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../config/database.js';

const isExecute = process.argv.includes('--execute');
const isDryRun = process.argv.includes('--dry-run') || !isExecute;

async function run() {
    await connectDB();
    const collection = mongoose.connection.db.collection('appointments');
    const indexes = await collection.indexes();

    const ttlIndexes = indexes.filter(
        (idx) =>
            idx.expireAfterSeconds !== undefined &&
            idx.key &&
            Object.prototype.hasOwnProperty.call(idx.key, 'expiresAt')
    );

    if (ttlIndexes.length === 0) {
        console.log('[MIGRATION] No TTL index found on appointments.expiresAt. Nothing to do.');
        await disconnectDB();
        return;
    }

    console.log(
        `[MIGRATION] Found ${ttlIndexes.length} TTL index(es) on appointments:`,
        ttlIndexes.map((i) => i.name)
    );

    if (isDryRun) {
        console.log('[MIGRATION] DRY RUN: Re-run with --execute to drop the TTL index(es). No records or indexes were modified.');
        await disconnectDB();
        return;
    }

    for (const idx of ttlIndexes) {
        await collection.dropIndex(idx.name);
        console.log(`[MIGRATION] Dropped TTL index: ${idx.name}`);
    }

    console.log('[MIGRATION] Completed safely. Existing appointment documents were preserved.');
    await disconnectDB();
}

run().catch(async (err) => {
    console.error('[MIGRATION] Failed:', err.message);
    await disconnectDB().catch(() => {});
    process.exit(1);
});
