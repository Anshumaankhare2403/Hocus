import type { PlatformAdapter } from '../types.js';

export const greenhouseAdapter: PlatformAdapter = {
  id: 'greenhouse',
  name: 'Greenhouse',
  matches(url: string, doc: Document) {
    return (
      /greenhouse\.io/i.test(url) ||
      Boolean(doc.querySelector('#application_form[action*="greenhouse"], #grnhse_app, form#application-form'))
    );
  },
  extractJobContext(_url: string, doc: Document) {
    const jobTitle =
      doc.querySelector('.app-title, .job-title, h1')?.textContent?.trim() ||
      doc.title.replace(/^Job Application for\s+/i, '').trim() ||
      undefined;
    const companyName =
      doc.querySelector('.company-name')?.textContent?.replace(/^at\s+/i, '').trim() ||
      undefined;
    return { jobTitle, companyName };
  },
  getFieldHints: () => [
    { key: 'firstName', selectors: ['#first_name', 'input[name="first_name"]'], confidenceBoost: 0.75 },
    { key: 'lastName', selectors: ['#last_name', 'input[name="last_name"]'], confidenceBoost: 0.75 },
    { key: 'email', selectors: ['#email', 'input[name="email"]'], confidenceBoost: 0.75 },
    { key: 'phone', selectors: ['#phone', 'input[name="phone"]'], confidenceBoost: 0.75 },
    { key: 'currentCity', selectors: ['#job_application_location', 'input[name*="location" i]'], confidenceBoost: 0.55 },
    { key: 'linkedinUrl', selectors: ['input[name*="LinkedIn" i]', 'input[aria-label*="LinkedIn" i]'], confidenceBoost: 0.7 },
    { key: 'githubUrl', selectors: ['input[name*="GitHub" i]', 'input[aria-label*="GitHub" i]'], confidenceBoost: 0.7 },
    { key: 'portfolioUrl', selectors: ['input[name*="Portfolio" i]', 'input[name*="Website" i]'], confidenceBoost: 0.65 },
  ],
  getResumeInputSelectors: () => [
    'input[type="file"]#resume',
    'input[type="file"][data-field="resume"]',
    'input[type="file"][name="job_application[resume]"]',
    'input[type="file"][name*="resume" i]',
  ],
  getFormRootSelectors: () => ['#application_form', '#application-form', 'form'],
};
