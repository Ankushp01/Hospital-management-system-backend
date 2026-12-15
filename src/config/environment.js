import dotenv from 'dotenv';

dotenv.config({ path: './.env' });

const isTest = process.env.NODE_ENV === 'test';
const isProd = process.env.NODE_ENV === 'production';

function getRequiredEnv(name, fallbackForDevOrTest = undefined) {
    const value = process.env[name];
    if (value && value.trim() !== '') {
        return value.trim();
    }
    if (!isProd && fallbackForDevOrTest !== undefined) {
        return fallbackForDevOrTest;
    }
    if (isTest && fallbackForDevOrTest !== undefined) {
        return fallbackForDevOrTest;
    }
    throw new Error(`Missing required environment variable: ${name}`);
}

export function loadEnv() {
    const nodeEnv = process.env.NODE_ENV || 'development';
    const frontendUrlsRaw = process.env.FRONTEND_URL || 'http://localhost:5173';
    const allowedOrigins = frontendUrlsRaw
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean);

    return Object.freeze({
        nodeEnv,
        isProd: nodeEnv === 'production',
        isTest: nodeEnv === 'test',
        port: Number(process.env.PORT) || 8000,
        mongoUri: isTest
            ? process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/hospital_test'
            : getRequiredEnv('MONGODB_URI'),
        accessTokenSecret: getRequiredEnv(
            'ACCESS_TOKEN_SECRET',
            isTest ? 'test-access-secret-key-min-32-chars!!' : undefined
        ),
        accessTokenExpiry: process.env.ACCESS_TOKEN_EXPIRY || '15m',
        refreshTokenSecret: getRequiredEnv(
            'REFRESH_TOKEN_SECRET',
            isTest ? 'test-refresh-secret-key-min-32-chars!' : undefined
        ),
        refreshTokenExpiry: process.env.REFRESH_TOKEN_EXPIRY || '7d',
        allowedOrigins,
        cookieSecure:
            process.env.COOKIE_SECURE !== undefined
                ? process.env.COOKIE_SECURE === 'true'
                : nodeEnv === 'production',
        cookieSameSite:
            process.env.COOKIE_SAME_SITE || (nodeEnv === 'production' ? 'none' : 'lax'),
        cloudinary: {
            cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
            apiKey: process.env.CLOUDINARY_API_KEY || '',
            apiSecret: process.env.CLOUDINARY_API_SECRET || '',
        },
    });
}

export const env = loadEnv();
