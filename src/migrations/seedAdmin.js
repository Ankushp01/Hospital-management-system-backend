/**
 * Explicit Admin Provisioning Script
 *
 * Usage:
 *   ADMIN_EMAIL="admin@hospital.local" ADMIN_PASSWORD="StrongPassword123!" ADMIN_FULL_NAME="System Admin" node src/migrations/seedAdmin.js
 */

import { connectDB, disconnectDB } from '../config/database.js';
import { User } from '../models/user.model.js';
import { ROLES } from '../constants/roles.js';

async function seedAdmin() {
    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD;
    const fullName = process.env.ADMIN_FULL_NAME?.trim() || 'Hospital Administrator';

    if (!email || !password || password.length < 8) {
        console.error('[SEED] ERROR: ADMIN_EMAIL and ADMIN_PASSWORD (min 8 chars) are required.');
        process.exit(1);
    }

    await connectDB();

    const existing = await User.findOne({ email });
    if (existing) {
        console.log(`[SEED] Admin user already exists for ${email}. Skipping creation.`);
        await disconnectDB();
        return;
    }

    await User.create({
        fullName,
        email,
        password,
        profession: ROLES.ADMIN,
    });

    console.log(`[SEED] Provisioned initial Admin account for ${email}.`);
    await disconnectDB();
}

seedAdmin().catch(async (err) => {
    console.error('[SEED] Failed:', err.message);
    await disconnectDB().catch(() => {});
    process.exit(1);
});
