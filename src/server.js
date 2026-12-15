import { connectDB } from './config/database.js';
import { env } from './config/environment.js';
import { app } from './app.js';

export async function startServer() {
    await connectDB();
    return app.listen(env.port, () => {
        console.log(`Hospital backend listening on port ${env.port} (${env.nodeEnv})`);
    });
}

if (process.env.NODE_ENV !== 'test') {
    startServer().catch((err) => {
        console.error('Failed to start server:', err.message);
        process.exit(1);
    });
}
