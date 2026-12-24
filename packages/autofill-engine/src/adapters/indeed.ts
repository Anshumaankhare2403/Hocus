import type { PlatformAdapter } from '../types.js';

export const indeedAdapter: PlatformAdapter = {
  id: 'indeed',
  name: 'Indeed Apply',
  matches(url: string, doc: Document) {
    return (
      /indeed\./i.test(url) ||
      Boolean(doc.querySelector('#ia-container, [data-testid="ia-ApplyForm"]'))
    );
  },
  extractJobContext(_url: string, doc: Document) {
    const jobTitle =
      doc.querySelector('[data-testid="ia-JobTitle"], .ia-JobTitle, h1')?.textContent?.trim() ||
      doc.title.replace(/\s*-\s*Indeed.*$/i, '').trim() ||
      undefined;
    const companyName =
      doc.querySelector('[data-testid="ia-CompanyName"], .ia-CompanyName')?.textContent?.trim() ||
      undefined;
    return { jobTitle, companyName };
  },
  getFieldHints: () => [
    {
      key: 'firstName',
      selectors: ['input[id="input-applicant.firstName"]', 'input[name="applicant.firstName"]'],
      confidenceBoost: 0.7,
    },
    {
      key: 'lastName',
      selectors: ['input[id="input-applicant.lastName"]', 'input[name="applicant.lastName"]'],
      confidenceBoost: 0.7,
    },
    {
      key: 'fullName',
      selectors: ['input[id="input-applicant.name"]', 'input[name="applicant.name"]'],
      confidenceBoost: 0.7,
    },
    {
      key: 'email',
      selectors: ['input[id="input-applicant.email"]', 'input[name="applicant.email"]'],
      confidenceBoost: 0.7,
    },
    {
      key: 'phone',
      selectors: ['input[id="input-applicant.phoneNumber"]', 'input[name="applicant.phoneNumber"]'],
      confidenceBoost: 0.7,
    },
    {
      key: 'currentCity',
      selectors: ['input[name="applicant.location.city"]'],
      confidenceBoost: 0.6,
    },
  ],
  getResumeInputSelectors: () => [
    'input[data-testid="ia-resume-upload"]',
    '#ia-FilePicker-resume',
    'input[type="file"][name*="resume" i]',
    'input[type="file"]',
  ],
  getFormRootSelectors: () => ['#ia-container', '[data-testid="ia-ApplyForm"]', 'form'],
};
