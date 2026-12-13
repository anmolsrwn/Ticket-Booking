import { existsSync } from 'node:fs';
import path from 'node:path';

// Load backend/.env when present (Node's built-in loader, no extra dependency).
const envFile = path.resolve(__dirname, '..', '.env');
if (process.env.NODE_ENV !== 'test' && existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable ${name}`);
  }
  return value;
}

/** Application settings, read once from the environment. */
export const config = {
  port: Number(process.env.PORT ?? 4000),
  databaseUrl: required('DATABASE_URL'),
  jwtSecret: required('JWT_SECRET'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '24h',
  bcryptRounds: Number(process.env.BCRYPT_ROUNDS ?? 10),
  /** OAuth client ID from Google Cloud. Without it, Sign in with Google is switched off. */
  googleClientId: process.env.GOOGLE_CLIENT_ID || undefined,
  /** Built website to serve alongside the API (relative to backend/), e.g. ../frontend/dist. */
  staticDir: process.env.STATIC_DIR ? path.resolve(__dirname, '..', process.env.STATIC_DIR) : undefined,
};
