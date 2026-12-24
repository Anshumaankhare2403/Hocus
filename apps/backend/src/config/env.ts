import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });

const isProd = process.env.NODE_ENV === 'production';

function resolveJwtSecret(): string {
  const configured = process.env.JWT_SECRET?.trim();
  if (configured && configured.length >= 32) {
    return configured;
  }
  if (isProd) {
    throw new Error('JWT_SECRET must be configured with at least 32 characters in production.');
  }
  return 'autoapply-pro-local-dev-secret-change-before-production-2026';
}

export const env = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd,
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/autoapply_pro',
  jwtSecret: resolveJwtSecret(),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  extensionJwtExpiresIn: process.env.EXTENSION_JWT_EXPIRES_IN || '30d',
  dashboardOrigin: process.env.DASHBOARD_ORIGIN || 'http://localhost:5173',
  uploadDir: path.resolve(process.cwd(), process.env.UPLOAD_DIR || './uploads'),
  maxResumeSizeBytes: Number(process.env.MAX_RESUME_SIZE_BYTES || 5 * 1024 * 1024),
  allowDevEmailPreview:
    !isProd && process.env.ALLOW_DEV_EMAIL_PREVIEW !== 'false',
  openaiApiKey: process.env.OPENAI_API_KEY?.trim() || '',
};
