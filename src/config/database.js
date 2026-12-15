import mongoose from 'mongoose';
import { env } from './environment.js';

export async function connectDB(uri = env.mongoUri) {
    if (!uri) {
        throw new Error('MongoDB connection URI is not configured');
    }

    if (mongoose.connection.readyState === 1) {
        return mongoose.connection;
    }

    try {
        const connectionInstance = await mongoose.connect(uri, {
            serverSelectionTimeoutMS: 10000,
        });
        return connectionInstance;
    } catch (error) {
        // Never re-throw raw connection strings or credentials
        throw new Error(`MongoDB connection failed: ${error.message}`);
    }
}

export async function disconnectDB() {
    if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
    }
}
