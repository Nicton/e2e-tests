import * as dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Load env from file one level above this module.
 * Supports both ".env" and "env" filenames.
 */
const ENV_FILE_CANDIDATES = [
  path.resolve(__dirname, '..', '.env'),
  path.resolve(__dirname, '..', 'env'),
];

const envFilePath = ENV_FILE_CANDIDATES.find((p) => fs.existsSync(p));

if (!envFilePath) {
  throw new Error(
    `Env file not found. Tried:\n- ${ENV_FILE_CANDIDATES.join('\n- ')}`
  );
}

dotenv.config({ path: envFilePath });

/**
 * Safe access to environment variables.
 */
export function env(name: string, fallback?: string): string {
  const raw = process.env[name];

  if (typeof raw === 'string') {
    const value = raw.trim();
    if (value.length > 0) return value;
  }

  if (fallback !== undefined) return fallback;

  throw new Error(`Missing required env var: ${name}`);
}

export function envOptional(name: string): string | undefined {
  const raw = process.env[name];
  if (typeof raw !== 'string') return undefined;

  const value = raw.trim();
  return value.length > 0 ? value : undefined;
}

export function envNumber(name: string, fallback?: number): number {
  const raw = process.env[name];

  if (typeof raw === 'string' && raw.trim().length > 0) {
    const n = Number(raw);
    if (!Number.isFinite(n)) {
      throw new Error(`Env var "${name}" must be a finite number, got: "${raw}"`);
    }
    return n;
  }

  if (fallback !== undefined) return fallback;

  throw new Error(`Missing required env var: ${name}`);
}

export function envBool(name: string, fallback?: boolean): boolean {
  const raw = process.env[name];

  if (typeof raw === 'string' && raw.trim().length > 0) {
    const v = raw.trim().toLowerCase();

    if (['true', '1', 'yes', 'y', 'on'].includes(v)) return true;
    if (['false', '0', 'no', 'n', 'off'].includes(v)) return false;

    throw new Error(
      `Env var "${name}" must be boolean-like (true/false/1/0/yes/no), got: "${raw}"`
    );
  }

  if (fallback !== undefined) return fallback;

  throw new Error(`Missing required env var: ${name}`);
}

/** Exported values */
export const BROWSERS = env('BROWSERS', 'chromium');
export const ENVIRONMENT = env('ENVIRONMENT');
export const CREATOR_E2E_EMAIL = env('CREATOR_E2E_EMAIL');
export const VIEWER_E2E_EMAIL = env('VIEWER_E2E_EMAIL');
export const TEST_PASSWORD = env('TEST_PASSWORD');
export const SSH_USERNAME = env('SSH_USERNAME');
export const SSH_HOST = env('SSH_HOST');
export const SSH_PRIVATE_KEY_PATH = env('SSH_PRIVATE_KEY_PATH');
export const SSH_PRIVATE_KEY = env('SSH_PRIVATE_KEY');
export const DB_MYSQL_PASSWORD = env('DB_MYSQL_PASSWORD');
export const DB_CONTAINER_ID = env('DB_CONTAINER_ID');
export const DB_MYSQL_USER = env('DB_MYSQL_USER');
export var DB_NAME = '';
export const CREATOR_SOURCE_EMAIL = env('CREATOR_SOURCE_EMAIL');
export const VIEWER_SOURCE_EMAIL = env('VIEWER_SOURCE_EMAIL');