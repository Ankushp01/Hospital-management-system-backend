import mongoose from 'mongoose';
import { env } from './environment.js';

export async function connectDB(uri = env.mongoUri) {
    if (mongoose.connection.readyState === 1) {
        return mongoose.connection;
    }

    const connectionInstance = await mongoose.connect(uri);
    return connectionInstance;
}

export async function disconnectDB() {
    if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
    }
}
