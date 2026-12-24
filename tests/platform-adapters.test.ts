import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import type { ExtensionBundle } from '@autoapply/shared-types';
import {
  detectPlatformAdapter,
  executeAutofillWithAdapter,
} from '../packages/autofill-engine/src/index.js';

const BUNDLE: ExtensionBundle = {
  profile: {
    firstName: 'Riya',
    lastName: 'Kapoor',
    fullName: 'Riya Kapoor',
    email: 'riya.kapoor@example.com',
    phone: '+91 9811122233',
    currentCity: 'Pune',
    state: 'Maharashtra',
    country: 'India',
    postalCode: '411001',
    fullAddress: '12 Koregaon Park, Pune',
    linkedinUrl: 'https://linkedin.com/in/riyakapoor',
    githubUrl: 'https://github.com/riyakapoor',
    portfolioUrl: 'https://riyakapoor.dev',
    headline: 'Backend Software Engineer',
  },
  education: [
    {
      id: 'e1',
      institution: 'COEP Technological University',
      degree: 'B.Tech',
      specialization: 'Computer Engineering',
      startYear: 2019,
      graduationYear: 2023,
      score: '9.2',
      scoreType: 'cgpa',
      isCurrent: false,
    },
  ],
  experience: [
    {
      id: 'ex1',
      companyName: 'FinStack',
      jobTitle: 'Backend Software Engineer',
      employmentType: 'full-time',
      startDate: '2023-07',
      currentlyWorking: true,
      jobDescription: 'Built Node.js and Go microservices.',
      responsibilities: ['Scaled APIs'],
    },
  ],
  skills: [
    { id: 's1', category: 'programming_language', name: 'TypeScript' },
    { id: 's2', category: 'database', name: 'MongoDB' },
  ],
  resumes: [],
};

function setupDataTransfer(dom: JSDOM) {
  const win = dom.window as unknown as Record<string, unknown>;
  class PolyDT {
    private filesArr: File[] = [];
    items = { add: (f: File) => this.filesArr.push(f) };
    get files() {
      const obj: Record<number, File> & { length: number; item: (i: number) => File | null } = {
        length: this.filesArr.length,
        item: (i: number) => this.filesArr[i] || null,
      };
      this.filesArr.forEach((f, idx) => (obj[idx] = f));
      return obj;
    }
  }
  win.DataTransfer = PolyDT;
  Object.defineProperty(dom.window.HTMLInputElement.prototype, 'files', {
    configurable: true,
    get() {
      return this._polyFiles || { length: 0, item: () => null };
    },
    set(val) {
      this._polyFiles = val;
    },
  });
}

const PDF_RESUME = {
  filename: 'riya-kapoor.pdf',
  mimeType: 'application/pdf',
  bytes: new TextEncoder().encode('%PDF-1.4 Riya Kapoor'),
};

describe('Website-Specific Platform Adapters Compatibility Tests', () => {
  it('supports LinkedIn Easy Apply adapter', () => {
    const dom = new JSDOM(`
      <div class="jobs-easy-apply-modal">
        <h1 class="jobs-unified-top-card__job-title">Backend Engineer</h1>
        <form>
          <input id="single-line-text-form-component-firstName" type="text" />
          <input id="single-line-text-form-component-lastName" type="text" />
          <input id="single-line-text-form-component-phoneNumber-nationalNumber" type="tel" />
          <input id="jobs-document-upload-file-input-upload-resume" type="file" accept=".pdf,.docx" />
        </form>
      </div>
    `);
    setupDataTransfer(dom);
    const doc = dom.window.document;
    const adapter = detectPlatformAdapter('https://www.linkedin.com/jobs/view/123', doc);
    expect(adapter.id).toBe('linkedin');

    const report = executeAutofillWithAdapter(doc, 'https://www.linkedin.com/jobs/view/123', BUNDLE, adapter, {
      resumeFile: PDF_RESUME,
    });
    expect(report.filledCount).toBe(3);
    expect(report.resumeAttach.attached).toBe(true);
    expect((doc.getElementById('single-line-text-form-component-firstName') as HTMLInputElement).value).toBe('Riya');
  });

  it('supports Indeed Apply adapter', () => {
    const dom = new JSDOM(`
      <div id="ia-container">
        <h1 data-testid="ia-JobTitle">Node.js Developer</h1>
        <form>
          <input id="input-applicant.firstName" name="applicant.firstName" type="text" />
          <input id="input-applicant.lastName" name="applicant.lastName" type="text" />
          <input id="input-applicant.email" name="applicant.email" type="email" />
          <input id="input-applicant.phoneNumber" name="applicant.phoneNumber" type="tel" />
          <input id="ia-FilePicker-resume" type="file" />
        </form>
      </div>
    `);
    setupDataTransfer(dom);
    const doc = dom.window.document;
    const adapter = detectPlatformAdapter('https://smartapply.indeed.com/beta/indeedapply', doc);
    expect(adapter.id).toBe('indeed');

    const report = executeAutofillWithAdapter(doc, 'https://smartapply.indeed.com/beta/indeedapply', BUNDLE, adapter, {
      resumeFile: PDF_RESUME,
    });
    expect(report.filledCount).toBe(4);
    expect(report.resumeAttach.attached).toBe(true);
  });

  it('supports Naukri adapter', () => {
    const dom = new JSDOM(`
      <form id="apply-form">
        <h1 class="jd-header-title">Software Developer</h1>
        <input name="name" type="text" />
        <input name="email" type="email" />
        <input name="mobile" type="tel" />
        <input name="city" type="text" />
        <input name="skills" type="text" />
        <input id="attachCV" type="file" />
      </form>
    `);
    setupDataTransfer(dom);
    const doc = dom.window.document;
    const adapter = detectPlatformAdapter('https://www.naukri.com/job-listings-123', doc);
    expect(adapter.id).toBe('naukri');

    const report = executeAutofillWithAdapter(doc, 'https://www.naukri.com/job-listings-123', BUNDLE, adapter, {
      resumeFile: PDF_RESUME,
    });
    expect(report.filledCount).toBe(5);
    expect((doc.querySelector('input[name="skills"]') as HTMLInputElement).value).toContain('TypeScript');
    expect(report.resumeAttach.attached).toBe(true);
  });

  it('supports Internshala adapter', () => {
    const dom = new JSDOM(`
      <form id="application_form">
        <h1 class="profile_on_detail_page">Backend Intern</h1>
        <input name="full_name" type="text" />
        <input name="email" type="email" />
        <input name="phone_primary" type="tel" />
        <input name="github" type="url" />
        <input id="custom_resume_upload" type="file" />
      </form>
    `);
    setupDataTransfer(dom);
    const doc = dom.window.document;
    const adapter = detectPlatformAdapter('https://internshala.com/internship/detail/123', doc);
    expect(adapter.id).toBe('internshala');

    const report = executeAutofillWithAdapter(doc, 'https://internshala.com/internship/detail/123', BUNDLE, adapter, {
      resumeFile: PDF_RESUME,
    });
    expect(report.filledCount).toBe(4);
    expect(report.resumeAttach.attached).toBe(true);
  });

  it('supports Wellfound adapter', () => {
    const dom = new JSDOM(`
      <div data-test="JobApplicationModal">
        <h1 data-test="JobTitle">Founding Engineer</h1>
        <form>
          <input name="user[name]" type="text" />
          <input name="user[email]" type="email" />
          <input name="linkedin_url" type="url" />
          <input name="github_url" type="url" />
          <input name="resume" type="file" />
        </form>
      </div>
    `);
    setupDataTransfer(dom);
    const doc = dom.window.document;
    const adapter = detectPlatformAdapter('https://wellfound.com/jobs/123', doc);
    expect(adapter.id).toBe('wellfound');

    const report = executeAutofillWithAdapter(doc, 'https://wellfound.com/jobs/123', BUNDLE, adapter, {
      resumeFile: PDF_RESUME,
    });
    expect(report.filledCount).toBe(4);
    expect(report.resumeAttach.attached).toBe(true);
  });

  it('supports Greenhouse adapter', () => {
    const dom = new JSDOM(`
      <form id="application_form" action="https://boards.greenhouse.io/acme/jobs/1">
        <h1 class="app-title">Platform Engineer</h1>
        <span class="company-name">at Acme</span>
        <input id="first_name" name="first_name" type="text" />
        <input id="last_name" name="last_name" type="text" />
        <input id="email" name="email" type="email" />
        <input id="phone" name="phone" type="tel" />
        <input name="job_application[answers_attributes][0][text_value]" aria-label="LinkedIn Profile" type="url" />
        <input id="resume" name="job_application[resume]" type="file" />
      </form>
    `);
    setupDataTransfer(dom);
    const doc = dom.window.document;
    const adapter = detectPlatformAdapter('https://boards.greenhouse.io/acme/jobs/1', doc);
    expect(adapter.id).toBe('greenhouse');

    const report = executeAutofillWithAdapter(doc, 'https://boards.greenhouse.io/acme/jobs/1', BUNDLE, adapter, {
      resumeFile: PDF_RESUME,
    });
    expect(report.filledCount).toBe(5);
    expect(report.jobTitleGuess).toBe('Platform Engineer');
    expect(report.companyNameGuess).toBe('Acme');
    expect(report.resumeAttach.attached).toBe(true);
  });

  it('supports Lever adapter', () => {
    const dom = new JSDOM(`
      <form class="application-form" action="https://jobs.lever.co/acme/123/apply">
        <div class="posting-headline"><h2>Staff Engineer</h2></div>
        <input name="name" type="text" />
        <input name="email" type="email" />
        <input name="phone" type="tel" />
        <input name="org" type="text" />
        <input name="urls[LinkedIn]" type="url" />
        <input name="urls[GitHub]" type="url" />
        <input name="urls[Portfolio]" type="url" />
        <input name="resume" type="file" />
      </form>
    `);
    setupDataTransfer(dom);
    const doc = dom.window.document;
    const adapter = detectPlatformAdapter('https://jobs.lever.co/acme/123/apply', doc);
    expect(adapter.id).toBe('lever');

    const report = executeAutofillWithAdapter(doc, 'https://jobs.lever.co/acme/123/apply', BUNDLE, adapter, {
      resumeFile: PDF_RESUME,
    });
    expect(report.filledCount).toBe(7);
    expect((doc.querySelector('input[name="org"]') as HTMLInputElement).value).toBe('FinStack');
    expect(report.resumeAttach.attached).toBe(true);
  });

  it('supports Workday adapter', () => {
    const dom = new JSDOM(`
      <div data-automation-id="applyFlowPage">
        <h2 data-automation-id="jobPostingHeader">Cloud Architect</h2>
        <input data-automation-id="legalNameSection_firstName" type="text" />
        <input data-automation-id="legalNameSection_lastName" type="text" />
        <input data-automation-id="email" type="email" />
        <input data-automation-id="phone-number" type="tel" />
        <input data-automation-id="addressSection_addressLine1" type="text" />
        <input data-automation-id="addressSection_city" type="text" />
        <input data-automation-id="addressSection_postalCode" type="text" />
        <input data-automation-id="linkedinQuestion" type="url" />
        <input data-automation-id="file-upload-input-ref" type="file" />
      </div>
    `);
    setupDataTransfer(dom);
    const doc = dom.window.document;
    const adapter = detectPlatformAdapter('https://acme.wd5.myworkdayjobs.com/en-US/Careers/job/1', doc);
    expect(adapter.id).toBe('workday');

    const report = executeAutofillWithAdapter(
      doc,
      'https://acme.wd5.myworkdayjobs.com/en-US/Careers/job/1',
      BUNDLE,
      adapter,
      { resumeFile: PDF_RESUME }
    );
    expect(report.filledCount).toBe(8);
    expect(report.resumeAttach.attached).toBe(true);
  });

  it('falls back cleanly to Generic adapter on custom company career portals', () => {
    const dom = new JSDOM(`
      <main>
        <h1>Software Engineer</h1>
        <form>
          <label for="a1">Full Name</label><input id="a1" type="text" />
          <label for="a2">Email</label><input id="a2" type="email" />
          <label for="a3">Degree</label><input id="a3" type="text" />
          <label for="a4">Graduation Year</label><input id="a4" type="number" />
        </form>
      </main>
    `);
    const doc = dom.window.document;
    const adapter = detectPlatformAdapter('https://careers.randomstartup.io/apply', doc);
    expect(adapter.id).toBe('generic');

    const report = executeAutofillWithAdapter(doc, 'https://careers.randomstartup.io/apply', BUNDLE, adapter);
    expect(report.filledCount).toBe(4);
    expect((doc.getElementById('a3') as HTMLInputElement).value).toBe('B.Tech');
    expect((doc.getElementById('a4') as HTMLInputElement).value).toBe('2023');
  });
});
