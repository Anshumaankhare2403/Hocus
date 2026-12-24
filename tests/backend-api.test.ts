import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import JSZip from 'jszip';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const TEST_DB_URI =
  process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/autoapply_pro_test';

let app: ReturnType<typeof import('../apps/backend/src/app.js').createApp>;
let tempUploadDir: string;

async function createMinimalDocxBuffer(text = 'Jane Doe\nFull Stack Developer\njane@example.com\nReact TypeScript Node.js MongoDB'): Promise<Buffer> {
  const zip = new JSZip();
  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`
  );
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`
  );
  zip.file(
    'word/document.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <w:p><w:r><w:t>${text.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</w:t></w:r></w:p>
  </w:body>
</w:document>`
  );
  return zip.generateAsync({ type: 'nodebuffer' });
}

function createMinimalPdfBuffer(bodyText = 'Alex Rivera - Cloud Engineer - AWS Docker Kubernetes'): Buffer {
  const content = `BT /F1 12 Tf 72 720 Td (${bodyText}) Tj ET`;
  const pdf = `%PDF-1.4
1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj
2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj
3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj
4 0 obj << /Length ${content.length} >> stream
${content}
endstream endobj
5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj
xref
0 6
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000241 00000 n 
0000000338 00000 n 
trailer << /Size 6 /Root 1 0 R >>
startxref
408
%%EOF`;
  return Buffer.from(pdf, 'utf-8');
}

describe('AutoApply Pro Backend API & Security Integration', () => {
  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.MONGODB_URI = TEST_DB_URI;
    tempUploadDir = await fs.mkdtemp(path.join(os.tmpdir(), 'autoapply-uploads-'));
    process.env.UPLOAD_DIR = tempUploadDir;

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
    if (tempUploadDir) {
      await fs.rm(tempUploadDir, { recursive: true, force: true });
    }
  });

  it('returns healthy status from GET /api/health', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.database).toBe('connected');
  });

  it('handles auth lifecycle: register, login, logout revocation, and password reset', async () => {
    // Reject weak password
    const weakRes = await request(app).post('/api/auth/register').send({
      name: 'Alex',
      email: 'alex@example.com',
      password: 'weak',
    });
    expect(weakRes.status).toBe(400);

    // Register user
    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Alex Rivera',
      email: 'alex@example.com',
      password: 'StrongPassword123',
    });
    expect(regRes.status).toBe(201);
    expect(regRes.body.token).toBeTruthy();
    expect(regRes.body.user.email).toBe('alex@example.com');
    expect(regRes.body.user.passwordHash).toBeUndefined();

    // Duplicate email rejected
    const dupRes = await request(app).post('/api/auth/register').send({
      name: 'Alex Duplicate',
      email: 'alex@example.com',
      password: 'StrongPassword123',
    });
    expect(dupRes.status).toBe(409);

    // Reject NoSQL operator injection
    const nosqlRes = await request(app).post('/api/auth/login').send({
      email: { $gt: '' },
      password: 'StrongPassword123',
    });
    expect(nosqlRes.status).toBe(400);

    // Logout revokes token immediately
    const token = regRes.body.token as string;
    const meBefore = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(meBefore.status).toBe(200);

    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${token}`);
    expect(logoutRes.status).toBe(200);

    const meAfterLogout = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(meAfterLogout.status).toBe(401);

    // Forgot & reset password
    const forgotRes = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'alex@example.com' });
    expect(forgotRes.status).toBe(200);
    const resetToken = forgotRes.body.devResetPreview?.resetToken as string;
    expect(resetToken).toBeTruthy();

    const resetRes = await request(app).post('/api/auth/reset-password').send({
      token: resetToken,
      password: 'UpdatedPassword456',
    });
    expect(resetRes.status).toBe(200);

    // Old password rejected, new password works
    const oldLogin = await request(app).post('/api/auth/login').send({
      email: 'alex@example.com',
      password: 'StrongPassword123',
    });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app).post('/api/auth/login').send({
      email: 'alex@example.com',
      password: 'UpdatedPassword456',
    });
    expect(newLogin.status).toBe(200);
    expect(newLogin.body.token).toBeTruthy();
  });

  it('enforces user isolation across profile, education, experience, skills, resumes, and applications', async () => {
    const userARes = await request(app).post('/api/auth/register').send({
      name: 'User A',
      email: 'usera@example.com',
      password: 'PasswordA123',
    });
    const userBRes = await request(app).post('/api/auth/register').send({
      name: 'User B',
      email: 'userb@example.com',
      password: 'PasswordB123',
    });

    const tokenA = userARes.body.token as string;
    const tokenB = userBRes.body.token as string;

    // Profile PUT/GET/DELETE
    const putProfile = await request(app)
      .put('/api/profile')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        firstName: 'Aarav',
        lastName: 'Sharma',
        fullName: 'Aarav Sharma',
        email: 'aarav@example.com',
        phone: '+91 9876543210',
        currentCity: 'Bengaluru',
        state: 'Karnataka',
        country: 'India',
        postalCode: '560001',
        fullAddress: '100 MG Road, Bengaluru',
        linkedinUrl: 'https://linkedin.com/in/aaravsharma',
        githubUrl: 'https://github.com/aaravsharma',
        portfolioUrl: 'https://aarav.dev',
      });
    expect(putProfile.status).toBe(200);
    expect(putProfile.body.profile.fullName).toBe('Aarav Sharma');

    // User B cannot see User A's profile
    const profileB = await request(app)
      .get('/api/profile')
      .set('Authorization', `Bearer ${tokenB}`);
    expect(profileB.status).toBe(200);
    expect(profileB.body.profile).toBeNull();

    // Education CRUD
    const eduCreate = await request(app)
      .post('/api/education')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        institution: 'IIT Bombay',
        degree: 'B.Tech',
        specialization: 'Computer Science',
        startYear: 2020,
        graduationYear: 2024,
        score: '9.1',
        scoreType: 'cgpa',
        isCurrent: false,
      });
    expect(eduCreate.status).toBe(201);
    const eduId = eduCreate.body.education.id as string;

    // User B cannot delete User A's education
    const eduForbidden = await request(app)
      .delete(`/api/education/${eduId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(eduForbidden.status).toBe(404);

    // Experience CRUD
    const expCreate = await request(app)
      .post('/api/experience')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        companyName: 'CloudScale',
        jobTitle: 'Full Stack Engineer',
        employmentType: 'full-time',
        startDate: '2024-06',
        currentlyWorking: true,
        jobDescription: 'Built TypeScript microservices and React dashboards.',
        responsibilities: ['Designed REST APIs', 'Built Chrome extensions'],
      });
    expect(expCreate.status).toBe(201);

    // Skills CRUD
    const skillCreate = await request(app)
      .post('/api/skills')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        category: 'cloud',
        name: 'AWS',
        proficiency: 'advanced',
      });
    expect(skillCreate.status).toBe(201);

    // Reject spoofed file masquerading as PDF
    const fakePdf = await request(app)
      .post('/api/resumes/upload')
      .set('Authorization', `Bearer ${tokenA}`)
      .attach('file', Buffer.from('MZ fake executable payload'), {
        filename: 'evil.pdf',
        contentType: 'application/pdf',
      });
    expect(fakePdf.status).toBe(400);

    // Upload valid PDF & DOCX resumes
    const pdfRes = await request(app)
      .post('/api/resumes/upload')
      .set('Authorization', `Bearer ${tokenA}`)
      .field('title', 'Cloud Engineer Resume')
      .field('category', 'Cloud Engineer')
      .field('keywords', 'AWS,Docker,Kubernetes')
      .attach('file', createMinimalPdfBuffer(), {
        filename: 'cloud-resume.pdf',
        contentType: 'application/pdf',
      });
    expect(pdfRes.status).toBe(201);
    expect(pdfRes.body.resume.isDefault).toBe(true);
    const pdfId = pdfRes.body.resume.id as string;

    const docxBuffer = await createMinimalDocxBuffer();
    const docxRes = await request(app)
      .post('/api/resumes/upload')
      .set('Authorization', `Bearer ${tokenA}`)
      .field('title', 'Full Stack Resume')
      .field('category', 'Full Stack Developer')
      .field('keywords', 'React,TypeScript,Node.js')
      .attach('file', docxBuffer, {
        filename: 'fullstack.docx',
        contentType:
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      });
    expect(docxRes.status).toBe(201);
    const docxId = docxRes.body.resume.id as string;

    // Parse DOCX resume without overwriting profile
    const parseRes = await request(app)
      .post(`/api/resumes/${docxId}/parse`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(parseRes.status).toBe(200);
    expect(parseRes.body.parsedPreview.skills).toContain('React');
    expect(parseRes.body.parsedPreview.personal.email).toBe('jane@example.com');

    const profileStillAarav = await request(app)
      .get('/api/profile')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(profileStillAarav.body.profile.fullName).toBe('Aarav Sharma');

    // Download resume bytes & check ownership
    const downloadA = await request(app)
      .get(`/api/resumes/${pdfId}/download`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(downloadA.status).toBe(200);
    expect(downloadA.headers['content-type']).toContain('application/pdf');
    expect(downloadA.headers['x-content-type-options']).toBe('nosniff');

    const downloadB = await request(app)
      .get(`/api/resumes/${pdfId}/download`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(downloadB.status).toBe(404);

    // Switch default resume
    const setDefaultRes = await request(app)
      .put(`/api/resumes/${docxId}/default`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(setDefaultRes.status).toBe(200);
    expect(setDefaultRes.body.resume.isDefault).toBe(true);

    // Connect extension & enforce least-privilege scope
    const extConnect = await request(app)
      .post('/api/extension/connect')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ deviceName: 'Chrome Test' });
    expect(extConnect.status).toBe(200);
    const extToken = extConnect.body.extensionToken as string;

    // Extension token can read profile/resumes and log activity
    const extProfile = await request(app)
      .get('/api/extension/profile')
      .set('Authorization', `Bearer ${extToken}`);
    expect(extProfile.status).toBe(200);
    expect(extProfile.body.profile.fullName).toBe('Aarav Sharma');
    expect(extProfile.body.education).toHaveLength(1);
    expect(extProfile.body.experience).toHaveLength(1);
    expect(extProfile.body.skills).toHaveLength(1);

    const extActivity = await request(app)
      .post('/api/extension/activity')
      .set('Authorization', `Bearer ${extToken}`)
      .send({
        platform: 'greenhouse',
        domain: 'boards.greenhouse.io',
        jobTitle: 'Full Stack Developer',
        companyName: 'Acme Corp',
        fieldsDetected: 8,
        fieldsFilled: 7,
        manualAttentionCount: 1,
        resumeId: docxId,
        resumeAttached: true,
      });
    expect(extActivity.status).toBe(201);

    // Extension token is forbidden from deleting account profile
    const extDeleteBlocked = await request(app)
      .delete('/api/profile')
      .set('Authorization', `Bearer ${extToken}`);
    expect(extDeleteBlocked.status).toBe(403);

    // Application tracking + overview aggregation
    const appCreate = await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        companyName: 'Acme Corp',
        jobTitle: 'Full Stack Developer',
        jobUrl: 'https://boards.greenhouse.io/acme/jobs/123',
        applicationDate: '2026-12-24',
        resumeId: docxId,
        status: 'applied',
        platform: 'greenhouse',
        notes: 'Autofilled via extension, reviewed and submitted manually.',
      });
    expect(appCreate.status).toBe(201);
    expect(appCreate.body.application.resumeTitle).toBe('Full Stack Resume');

    const overviewRes = await request(app)
      .get('/api/overview')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(overviewRes.status).toBe(200);
    expect(overviewRes.body.stats.totalResumes).toBe(2);
    expect(overviewRes.body.stats.activeProfiles).toBe(1);
    expect(overviewRes.body.stats.applicationsTracked).toBe(1);
    expect(overviewRes.body.stats.autofillActions).toBe(1);
    expect(overviewRes.body.stats.totalFieldsFilled).toBe(7);
    expect(overviewRes.body.stats.extensionConnected).toBe(true);
  });
});
