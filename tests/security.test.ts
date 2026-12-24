import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { resolveSafeUploadPath } from '../apps/backend/src/utils/fileSecurity.js';
import { logger } from '../apps/backend/src/utils/logger.js';

const TEST_DB_URI =
  process.env.TEST_SECURITY_DB_URI || 'mongodb://127.0.0.1:27017/autoapply_pro_sec_test';

let app: ReturnType<typeof import('../apps/backend/src/app.js').createApp>;
let tempDir: string;

describe('Security Controls: CORS, Path Traversal, Upload Limits, Log Redaction', () => {
  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.MONGODB_URI = TEST_DB_URI;
    process.env.MAX_RESUME_SIZE_BYTES = String(1024 * 100); // 100 KB for test
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'autoapply-sec-'));
    process.env.UPLOAD_DIR = tempDir;

    const [{ connectDatabase }, { createApp }] = await Promise.all([
      import('../apps/backend/src/config/db.js'),
      import('../apps/backend/src/app.js'),
    ]);
    await connectDatabase(TEST_DB_URI);
    await mongoose.connection.dropDatabase();
    app = createApp();
  });

  afterAll(async () => {
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
    if (tempDir) {
      await fs.rm(tempDir, { recursive: true, force: true });
    }
  });

  it('blocks unauthorized CORS origins while allowing dashboard and chrome-extension origins', async () => {
    const allowedDash = await request(app)
      .get('/api/health')
      .set('Origin', 'http://localhost:5173');
    expect(allowedDash.status).toBe(200);
    expect(allowedDash.headers['access-control-allow-origin']).toBe('http://localhost:5173');

    const allowedExt = await request(app)
      .get('/api/health')
      .set('Origin', 'chrome-extension://abcdefghijklmnop');
    expect(allowedExt.status).toBe(200);
    expect(allowedExt.headers['access-control-allow-origin']).toBe(
      'chrome-extension://abcdefghijklmnop'
    );

    const blocked = await request(app)
      .get('/api/health')
      .set('Origin', 'https://evil-phishing.example.com');
    expect(blocked.status).toBe(500);
    expect(blocked.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('prevents directory traversal in upload storage paths', () => {
    const root = path.resolve(os.tmpdir(), 'uploads');
    expect(() => resolveSafeUploadPath(root, '../etc/passwd')).toThrow();
    expect(() => resolveSafeUploadPath(root, '..\\secret.pdf')).toThrow();
    const safe = resolveSafeUploadPath(root, 'valid-uuid.pdf');
    expect(safe.startsWith(root + path.sep)).toBe(true);
  });

  it('rejects oversized resume uploads exceeding limit', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Sec Tester',
      email: 'sectest@example.com',
      password: 'PasswordSec123',
    });
    const token = reg.body.token as string;
    const bigPdf = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(200 * 1024, 'A')]);

    const res = await request(app)
      .post('/api/resumes/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', bigPdf, {
        filename: 'oversized.pdf',
        contentType: 'application/pdf',
      });
    expect([400, 413]).toContain(res.status);
  });

  it('redacts passwords, JWT tokens, and resume contents in structured logs', () => {
    const prevEnv = process.env.NODE_ENV;
    const prevVerbose = process.env.VERBOSE_TEST_LOGS;
    process.env.NODE_ENV = 'development';
    process.env.VERBOSE_TEST_LOGS = 'true';

    const spy = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    try {
      logger.info('Audit event', {
        userId: '123',
        password: 'MySecretPassword!',
        token: 'eyJhbGciOiJIUzI1NiJ9.secret',
        resumeText: 'Confidential resume body',
      });
      expect(spy).toHaveBeenCalledTimes(1);
      const output = spy.mock.calls[0][0] as string;
      expect(output).not.toContain('MySecretPassword!');
      expect(output).not.toContain('eyJhbGciOiJIUzI1NiJ9.secret');
      expect(output).not.toContain('Confidential resume body');
      expect(output).toContain('[REDACTED]');
    } finally {
      spy.mockRestore();
      process.env.NODE_ENV = prevEnv;
      process.env.VERBOSE_TEST_LOGS = prevVerbose;
    }
  });
});
