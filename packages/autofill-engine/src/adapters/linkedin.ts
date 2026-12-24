import type { PlatformAdapter } from '../types.js';

export const linkedinAdapter: PlatformAdapter = {
  id: 'linkedin',
  name: 'LinkedIn Easy Apply',
  matches(url: string, doc: Document) {
    return (
      /linkedin\.com/i.test(url) ||
      Boolean(doc.querySelector('.jobs-easy-apply-modal, [data-test-modal-id="easy-apply-modal"]'))
    );
  },
  extractJobContext(_url: string, doc: Document) {
    const jobTitle =
      doc.querySelector('.jobs-unified-top-card__job-title, .job-details-jobs-unified-top-card__job-title, h1')?.textContent?.trim() ||
      doc.title.replace(/\s*\|\s*LinkedIn.*$/i, '').trim() ||
      undefined;
    const companyName =
      doc.querySelector('.jobs-unified-top-card__company-name, .job-details-jobs-unified-top-card__company-name')?.textContent?.trim() ||
      undefined;
    return { jobTitle, companyName };
  },
  getFieldHints: () => [
    {
      key: 'firstName',
      selectors: ['input[id*="firstName" i]', 'input[name*="firstName" i]'],
      confidenceBoost: 0.6,
    },
    {
      key: 'lastName',
      selectors: ['input[id*="lastName" i]', 'input[name*="lastName" i]'],
      confidenceBoost: 0.6,
    },
    {
      key: 'email',
      selectors: ['input[id*="email" i]', 'select[id*="email" i]'],
      confidenceBoost: 0.55,
    },
    {
      key: 'phone',
      selectors: ['input[id*="phoneNumber" i]', 'input[id*="phone" i]'],
      confidenceBoost: 0.6,
    },
    {
      key: 'currentCity',
      selectors: ['input[id*="city" i]', 'input[aria-label*="City" i]'],
      confidenceBoost: 0.55,
    },
  ],
  getResumeInputSelectors: () => [
    'input[type="file"][id*="jobs-document-upload"]',
    '.jobs-document-upload__input',
    'input[type="file"][name="file"]',
    'input[type="file"]',
  ],
  getFormRootSelectors: () => ['.jobs-easy-apply-modal', 'form'],
};
