import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import type { ExtensionBundle, ResumeMetadata } from '@autoapply/shared-types';
import {
  detectAndMatchFields,
  executeAutofillWithAdapter,
  genericAdapter,
  observeDynamicForms,
  selectBestResume,
} from '../packages/autofill-engine/src/index.js';

const SAMPLE_BUNDLE: ExtensionBundle = {
  profile: {
    firstName: 'Maya',
    lastName: 'Patel',
    fullName: 'Maya Patel',
    email: 'maya.patel@example.com',
    phone: '+1-415-555-0192',
    alternatePhone: '+1-415-555-0100',
    dateOfBirth: '1999-04-12',
    gender: 'Female',
    currentCity: 'San Francisco',
    state: 'California',
    country: 'United States',
    postalCode: '94105',
    fullAddress: '500 Howard St, San Francisco, CA 94105',
    linkedinUrl: 'https://linkedin.com/in/mayapatel',
    githubUrl: 'https://github.com/mayapatel',
    portfolioUrl: 'https://mayapatel.dev',
    headline: 'Senior Full Stack Engineer',
    summary: '6 years building TypeScript, React, and AWS cloud systems.',
  },
  education: [
    {
      id: 'edu-1',
      institution: 'UC Berkeley',
      degree: 'B.S.',
      specialization: 'Computer Science',
      startYear: 2016,
      graduationYear: 2020,
      score: '3.9',
      scoreType: 'cgpa',
      isCurrent: false,
    },
  ],
  experience: [
    {
      id: 'exp-1',
      companyName: 'CloudWorks',
      jobTitle: 'Senior Full Stack Engineer',
      employmentType: 'full-time',
      startDate: '2022-01',
      endDate: null,
      currentlyWorking: true,
      jobDescription: 'Lead architect on React and Node.js services.',
      responsibilities: ['Built autofill pipelines'],
    },
  ],
  skills: [
    { id: 's1', category: 'programming_language', name: 'TypeScript' },
    { id: 's2', category: 'framework', name: 'React' },
    { id: 's3', category: 'cloud', name: 'AWS' },
  ],
  resumes: [],
};

describe('Autofill Engine Core: Detection, Confidence, Events, Dynamic Forms & Resume Selector', () => {
  it('detects and fills standard personal, education, URL, and dropdown fields while dispatching input/change events', () => {
    const dom = new JSDOM(`
      <!doctype html>
      <html>
        <head><title>Senior Full Stack Developer - Acme</title></head>
        <body>
          <h1>Senior Full Stack Developer</h1>
          <form>
            <label for="fname">First Name</label>
            <input id="fname" name="first_name" type="text" required />

            <label for="lname">Last Name</label>
            <input id="lname" name="last_name" type="text" required />

            <label for="email">Email Address</label>
            <input id="email" name="email" type="email" required />

            <label for="phone">Phone Number</label>
            <input id="phone" name="phone" type="tel" required />

            <label for="country">Country</label>
            <select id="country" name="country" required>
              <option value="">Select...</option>
              <option value="IN">India</option>
              <option value="US">United States</option>
            </select>

            <label for="linkedin">LinkedIn Profile</label>
            <input id="linkedin" name="linkedin_url" type="url" />

            <label for="uni">University</label>
            <input id="uni" name="university" type="text" />

            <label for="ambig">Reference / Recruiter Email</label>
            <input id="ambig" name="recruiter_email" type="email" required />

            <label for="captcha">Enter CAPTCHA verification code</label>
            <input id="captcha" name="captcha_code" type="text" />
          </form>
        </body>
      </html>
    `);

    const doc = dom.window.document;
    let inputEvents = 0;
    let changeEvents = 0;
    doc.getElementById('fname')!.addEventListener('input', () => inputEvents++);
    doc.getElementById('country')!.addEventListener('change', () => changeEvents++);

    const report = executeAutofillWithAdapter(
      doc,
      'https://careers.acme.com/apply',
      SAMPLE_BUNDLE,
      genericAdapter
    );

    expect((doc.getElementById('fname') as HTMLInputElement).value).toBe('Maya');
    expect((doc.getElementById('lname') as HTMLInputElement).value).toBe('Patel');
    expect((doc.getElementById('email') as HTMLInputElement).value).toBe('maya.patel@example.com');
    expect((doc.getElementById('phone') as HTMLInputElement).value).toBe('+1-415-555-0192');
    expect((doc.getElementById('country') as HTMLSelectElement).value).toBe('US');
    expect((doc.getElementById('linkedin') as HTMLInputElement).value).toBe('https://linkedin.com/in/mayapatel');
    expect((doc.getElementById('uni') as HTMLInputElement).value).toBe('UC Berkeley');

    // Never guess or fill recruiter email with applicant's email!
    expect((doc.getElementById('ambig') as HTMLInputElement).value).toBe('');
    // Never touch CAPTCHA fields!
    expect((doc.getElementById('captcha') as HTMLInputElement).value).toBe('');

    expect(inputEvents).toBeGreaterThanOrEqual(1);
    expect(changeEvents).toBeGreaterThanOrEqual(1);
    expect(report.filledCount).toBe(7);
    expect(report.manualAttentionCount).toBe(1);
  });

  it('rejects ambiguous custom fields below confidence threshold', () => {
    const dom = new JSDOM(`
      <form>
        <label for="x1">Field 42</label>
        <input id="x1" name="custom_q_42" type="text" />
      </form>
    `);
    const detected = detectAndMatchFields(dom.window.document, [], 0.65);
    expect(detected).toHaveLength(1);
    expect(detected[0].mappedKey).toBe('unknown');
    expect(detected[0].confidence).toBeLessThan(0.65);
  });

  it('observes dynamically added form steps via MutationObserver', async () => {
    const dom = new JSDOM(`<html><body><form id="app-form"></form></body></html>`);
    const doc = dom.window.document;
    let observerCalls = 0;

    const stop = observeDynamicForms(
      doc.body,
      () => {
        observerCalls += 1;
        executeAutofillWithAdapter(doc, 'https://example.com/step2', SAMPLE_BUNDLE, genericAdapter);
      },
      30
    );

    const step2 = doc.createElement('div');
    step2.innerHTML = `<label for="gh">GitHub URL</label><input id="gh" name="github" type="url" />`;
    doc.getElementById('app-form')!.appendChild(step2);

    await new Promise((r) => setTimeout(r, 120));
    stop();

    expect(observerCalls).toBeGreaterThanOrEqual(1);
    expect((doc.getElementById('gh') as HTMLInputElement).value).toBe('https://github.com/mayapatel');
  });

  it('selects the right tailored resume based on role category and keywords', () => {
    const resumes: ResumeMetadata[] = [
      {
        id: 'r-fs',
        title: 'Full Stack Resume',
        originalFilename: 'fullstack.pdf',
        mimeType: 'application/pdf',
        fileSize: 1000,
        category: 'Full Stack Developer',
        keywords: ['React', 'TypeScript', 'Node.js'],
        isDefault: true,
        storageMode: 'cloud',
        usageCount: 2,
        createdAt: '2026-01-01',
        updatedAt: '2026-01-01',
      },
      {
        id: 'r-cloud',
        title: 'Cloud & DevOps Resume',
        originalFilename: 'cloud.pdf',
        mimeType: 'application/pdf',
        fileSize: 1000,
        category: 'Cloud Engineer',
        keywords: ['AWS', 'Docker', 'Kubernetes', 'Terraform'],
        isDefault: false,
        storageMode: 'cloud',
        usageCount: 0,
        createdAt: '2026-01-01',
        updatedAt: '2026-01-01',
      },
      {
        id: 'r-data',
        title: 'Data Analytics Resume',
        originalFilename: 'data.pdf',
        mimeType: 'application/pdf',
        fileSize: 1000,
        category: 'Data Analyst',
        keywords: ['SQL', 'Tableau', 'Pandas'],
        isDefault: false,
        storageMode: 'cloud',
        usageCount: 0,
        createdAt: '2026-01-01',
        updatedAt: '2026-01-01',
      },
    ];

    const cloudPick = selectBestResume(resumes, {
      jobTitle: 'Senior Cloud Engineer (AWS / Kubernetes)',
    });
    expect(cloudPick.resume?.id).toBe('r-cloud');

    const dataPick = selectBestResume(resumes, {
      jobTitle: 'Data Analyst',
      bodySnippet: 'Requires SQL and Tableau reporting experience.',
    });
    expect(dataPick.resume?.id).toBe('r-data');

    const fallbackPick = selectBestResume(resumes, {
      jobTitle: 'Operations Coordinator',
    });
    expect(fallbackPick.resume?.id).toBe('r-fs');
  });
});
