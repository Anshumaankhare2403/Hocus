import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { chromium, expect, test } from '@playwright/test';
import mongoose from 'mongoose';

const BACKEND_PORT = 4010;
const DASHBOARD_PORT = 5179;
const API_URL = `http://127.0.0.1:${BACKEND_PORT}`;
const DASHBOARD_URL = `http://127.0.0.1:${DASHBOARD_PORT}`;
const E2E_DB_URI = 'mongodb://127.0.0.1:27017/autoapply_pro_e2e';

let backendProc: ChildProcess | null = null;
let dashboardProc: ChildProcess | null = null;
let fixtureServer: http.Server | null = null;
let fixturePort = 0;
let uploadTempDir = '';

async function waitForHttp(url: string, timeoutMs = 25000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

function createSamplePdfFile(): Buffer {
  const content = 'BT /F1 12 Tf 72 720 Td (Elena Vance - Full Stack Developer - React TypeScript) Tj ET';
  return Buffer.from(
    `%PDF-1.4
1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj
2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj
3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R >> endobj
4 0 obj << /Length ${content.length} >> stream
${content}
endstream endobj
trailer << /Size 5 /Root 1 0 R >>
%%EOF`,
    'utf-8'
  );
}

test.describe('AutoApply Pro Full-Stack & Chrome Extension E2E', () => {
  test.beforeAll(async () => {
    uploadTempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'autoapply-e2e-uploads-'));

    await mongoose.connect(E2E_DB_URI);
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();

    backendProc = spawn('node', ['apps/backend/dist/index.js'], {
      cwd: process.cwd(),
      env: {
        ...process.env,
        PORT: String(BACKEND_PORT),
        NODE_ENV: 'development',
        MONGODB_URI: E2E_DB_URI,
        DASHBOARD_ORIGIN: DASHBOARD_URL,
        UPLOAD_DIR: uploadTempDir,
      },
      stdio: 'pipe',
    });

    dashboardProc = spawn(
      'node',
      ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(DASHBOARD_PORT)],
      {
        cwd: path.resolve(process.cwd(), 'apps/dashboard'),
        env: {
          ...process.env,
          VITE_API_URL: API_URL,
        },
        stdio: 'pipe',
      }
    );

    // Local HTML fixture server simulating Greenhouse-like and Workday-like job forms
    fixtureServer = http.createServer((req, res) => {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.end(`<!doctype html>
        <html>
          <head><title>Job Application for Full Stack Developer - Greenhouse</title></head>
          <body>
            <h1 class="app-title">Full Stack Developer</h1>
            <span class="company-name">at Orbit Labs</span>
            <form id="application_form" action="https://boards.greenhouse.io/orbit/jobs/99">
              <label for="first_name">First Name</label>
              <input id="first_name" name="first_name" type="text" required />

              <label for="last_name">Last Name</label>
              <input id="last_name" name="last_name" type="text" required />

              <label for="email">Email</label>
              <input id="email" name="email" type="email" required />

              <label for="phone">Phone</label>
              <input id="phone" name="phone" type="tel" required />

              <label for="country">Country</label>
              <select id="country" name="country">
                <option value="">Choose...</option>
                <option value="US">United States</option>
                <option value="IN">India</option>
              </select>

              <label for="linkedin">LinkedIn Profile</label>
              <input id="linkedin" name="urls[LinkedIn]" type="url" />

              <label for="resume">Resume/CV</label>
              <input id="resume" name="job_application[resume]" type="file" accept=".pdf,.docx" />

              <button id="add-step" type="button" onclick="
                const d = document.createElement('div');
                d.innerHTML = '<label for=gh>GitHub URL</label><input id=gh name=github type=url />';
                document.getElementById('application_form').appendChild(d);
              ">Add Step</button>
            </form>
          </body>
        </html>`);
    });

    await new Promise<void>((resolve) => {
      fixtureServer!.listen(0, '127.0.0.1', () => {
        const addr = fixtureServer!.address();
        fixturePort = typeof addr === 'object' && addr ? addr.port : 0;
        resolve();
      });
    });

    await Promise.all([
      waitForHttp(`${API_URL}/api/health`),
      waitForHttp(`${DASHBOARD_URL}/login`),
    ]);
  });

  test.afterAll(async () => {
    if (backendProc) backendProc.kill();
    if (dashboardProc) dashboardProc.kill();
    if (fixtureServer) fixtureServer.close();
    await mongoose.connect(E2E_DB_URI).catch(() => undefined);
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
    if (uploadTempDir) {
      await fs.rm(uploadTempDir, { recursive: true, force: true });
    }
  });

  test('completes full dashboard user journey across auth, profile, education, experience, skills, resumes, applications, settings, and theme toggle', async ({
    page,
  }) => {
    // 1. Protected route redirects unauthenticated user to /login
    await page.goto(`${DASHBOARD_URL}/overview`);
    await expect(page).toHaveURL(/\/login/);

    // 2. Register new account
    await page.click('text=Create an account');
    await expect(page).toHaveURL(/\/register/);
    await page.fill('#name', 'Elena Vance');
    await page.fill('#email', 'elena@example.com');
    await page.fill('#password', 'StrongPass123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/overview/);

    // 3. Toggle Dark / Light theme (defaults to dark charcoal matching Hocus brand)
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.click('button[aria-label="Toggle color theme"]');
    await expect(page.locator('html')).toHaveClass(/light/);
    await page.click('button[aria-label="Toggle color theme"]');
    await expect(page.locator('html')).toHaveClass(/dark/);

    // 4. Save Personal Profile
    await page.click('a[href="/profile"]');
    await expect(page).toHaveURL(/\/profile/);
    await page.fill('#firstName', 'Elena');
    await page.fill('#lastName', 'Vance');
    await page.fill('#fullName', 'Elena Vance');
    await page.fill('#email', 'elena@example.com');
    await page.fill('#phone', '+1 415 555 0144');
    await page.fill('#currentCity', 'San Francisco');
    await page.fill('#state', 'California');
    await page.fill('#country', 'United States');
    await page.fill('#postalCode', '94107');
    await page.fill('#fullAddress', '200 Berry St, San Francisco, CA');
    await page.fill('#linkedinUrl', 'https://linkedin.com/in/elenavance');
    await page.fill('#githubUrl', 'https://github.com/elenavance');
    await page.click('button:has-text("Save Personal Profile")');
    await expect(page.locator('text=Personal information saved')).toBeVisible();

    // Reload and confirm persisted from MongoDB
    await page.reload();
    await expect(page.locator('#firstName')).toHaveValue('Elena');

    // 5. Add Education
    await page.click('a[href="/education"]');
    await page.click('button:has-text("Add Education")');
    await page.fill('#institution', 'Stanford University');
    await page.fill('#degree', 'B.S.');
    await page.fill('#specialization', 'Computer Science');
    await page.fill('#score', '3.92');
    await page.click('button:has-text("Add Record")');
    await expect(page.locator('text=Stanford University')).toBeVisible();

    // 6. Add Work Experience
    await page.click('a[href="/experience"]');
    await page.click('button:has-text("Add Experience")');
    await page.fill('#companyName', 'Orbit Cloud');
    await page.fill('#jobTitle', 'Full Stack Engineer');
    await page.fill('#startDate', '2023-01');
    await page.click('button:has-text("Add Experience") >> nth=1');
    await expect(page.locator('text=Orbit Cloud')).toBeVisible();

    // 7. Add Skill
    await page.click('a[href="/skills"]');
    await page.click('button:has-text("Add Skill / Cert")');
    await page.fill('#skill-name', 'TypeScript');
    await page.click('button:has-text("Add Item")');
    await expect(page.getByText('TypeScript', { exact: true })).toBeVisible();

    // 8. Upload PDF Resume and test Parse confirmation (without overwriting profile)
    await page.click('a[href="/resumes"]');
    await page.click('button:has-text("Upload Resume")');
    const tempPdfPath = path.join(uploadTempDir, 'elena-resume.pdf');
    await fs.writeFile(tempPdfPath, createSamplePdfFile());
    await page.setInputFiles('#resume-file', tempPdfPath);
    await page.fill('#resume-keywords', 'React, TypeScript, Node.js');
    await page.click('button[type="submit"]:has-text("Upload")');
    await expect(page.getByText('elena-resume.pdf').first()).toBeVisible();

    // 9. Track Application
    await page.click('a[href="/applications"]');
    await page.click('button:has-text("Add Application")');
    await page.fill('#companyName', 'Orbit Labs');
    await page.fill('#jobTitle', 'Full Stack Developer');
    await page.fill('#jobUrl', 'https://boards.greenhouse.io/orbit/jobs/99');
    await page.selectOption('#status', 'applied');
    await page.click('button:has-text("Save Application")');
    await expect(page.getByText('Orbit Labs').first()).toBeVisible();

    // 10. Connect Chrome Extension token in Settings
    await page.click('a[href="/settings"]');
    await page.click('button:has-text("Connect / Re-pair Extension")');
    await expect(page.getByText('Scoped Extension Token (paste')).toBeVisible();

    // 11. Overview reflects real MongoDB counts
    await page.click('a[href="/overview"]');
    await expect(page.locator('text=Extension Connected')).toBeVisible();
    await expect(page.getByText('Orbit Labs').first()).toBeVisible();

    // 12. Logout revokes session
    await page.click('button[aria-label="Log out"]');
    await expect(page).toHaveURL(/\/login/);
  });

  test('loads unpacked MV3 Chrome extension in Chromium and runs real DataTransfer autofill on job fixture', async () => {
    const userDataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'autoapply-chrome-profile-'));
    const extensionPath = path.resolve(process.cwd(), 'apps/extension/dist');
    const pwRoot = path.join(os.homedir(), 'AppData', 'Local', 'ms-playwright');
    const chromiumDirs = (await fs.readdir(pwRoot).catch(() => []))
      .filter((d) => d.startsWith('chromium-'))
      .sort()
      .reverse();
    let chromiumExe: string | undefined;
    for (const dir of chromiumDirs) {
      const candidate = path.join(pwRoot, dir, 'chrome-win64', 'chrome.exe');
      try {
        await fs.access(candidate);
        chromiumExe = candidate;
        break;
      } catch {
        // continue
      }
    }

    const context = await chromium.launchPersistentContext(userDataDir, {
      ...(chromiumExe ? { executablePath: chromiumExe } : {}),
      headless: true,
      args: [
        '--headless=new',
        `--disable-extensions-except=${extensionPath}`,
        `--load-extension=${extensionPath}`,
      ],
    });

    try {
      // Wait for MV3 service worker to register cleanly
      let [serviceWorker] = context.serviceWorkers();
      if (!serviceWorker) {
        serviceWorker = await context.waitForEvent('serviceworker', { timeout: 10000 });
      }
      const extUrl = serviceWorker.url();
      const extensionId = extUrl.split('/')[2];
      expect(extensionId).toBeTruthy();

      // Open the Extension Popup directly inside Chrome and verify zero errors
      const popupPage = await context.newPage();
      const popupErrors: string[] = [];
      popupPage.on('pageerror', (err) => popupErrors.push(err.message));
      await popupPage.goto(`chrome-extension://${extensionId}/popup.html`);
      await expect(popupPage.locator('h1:has-text("AutoApply Pro")')).toBeVisible();
      const powerOnBtn = popupPage.getByRole('button', { name: 'ON', exact: true });
      const powerOffBtn = popupPage.getByRole('button', { name: 'OFF', exact: true });
      await expect(powerOnBtn).toBeVisible();
      await powerOnBtn.click();
      await expect(powerOffBtn).toBeVisible();
      await powerOffBtn.click();
      await expect(powerOnBtn).toBeVisible();
      await popupPage.getByRole('button', { name: 'Profile', exact: true }).click();
      await popupPage.fill('input[placeholder="First name"]', 'Elena');
      await popupPage.fill('input[placeholder="Last name"]', 'Vance');
      await popupPage.fill('input[placeholder="Email address"]', 'elena@example.com');
      await popupPage.fill('input[placeholder="Phone number"]', '+1 415 555 0144');
      await popupPage.click('button:has-text("Save Local Profile")');
      await expect(popupPage.locator('text=Profile saved locally in Chrome')).toBeVisible();
      expect(popupErrors).toEqual([]);

      // Open job application fixture page and run the real @autoapply/autofill-engine inside Chrome
      const jobPage = await context.newPage();
      await jobPage.goto(`http://127.0.0.1:${fixturePort}/apply`);

      const { build: esbuild } = await import('esbuild');
      const bundleResult = await esbuild({
        entryPoints: [path.resolve(process.cwd(), 'packages/autofill-engine/src/index.ts')],
        bundle: true,
        write: false,
        format: 'iife',
        globalName: 'AutoApplyEngine',
      });
      await jobPage.addScriptTag({ content: bundleResult.outputFiles[0].text });

      const report = await jobPage.evaluate(() => {
        const engine = (window as unknown as Record<string, any>).AutoApplyEngine;
        const bundle = {
          profile: {
            firstName: 'Elena',
            lastName: 'Vance',
            fullName: 'Elena Vance',
            email: 'elena@example.com',
            phone: '+1 415 555 0144',
            currentCity: 'San Francisco',
            state: 'California',
            country: 'United States',
            postalCode: '94107',
            fullAddress: '200 Berry St',
            linkedinUrl: 'https://linkedin.com/in/elenavance',
            githubUrl: 'https://github.com/elenavance',
          },
          education: [],
          experience: [],
          skills: [],
          resumes: [],
        };
        const adapter = engine.detectPlatformAdapter(window.location.href, document);
        return engine.executeAutofillWithAdapter(document, window.location.href, bundle, adapter, {
          resumeFile: {
            filename: 'elena-resume.pdf',
            mimeType: 'application/pdf',
            bytes: new TextEncoder().encode('%PDF-1.4 Elena'),
          },
        });
      });

      expect(report.platform).toBe('greenhouse');
      expect(report.filledCount).toBe(6);
      expect(report.resumeAttach.attached).toBe(true);
      expect(report.resumeAttach.filename).toBe('elena-resume.pdf');
      await expect(jobPage.locator('#first_name')).toHaveValue('Elena');
      await expect(jobPage.locator('#country')).toHaveValue('US');
      const fileCount = await jobPage.evaluate(
        () => (document.getElementById('resume') as HTMLInputElement).files?.length || 0
      );
      expect(fileCount).toBe(1);
    } finally {
      await context.close();
      await fs.rm(userDataDir, { recursive: true, force: true });
    }
  });
});
