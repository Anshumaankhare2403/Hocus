import type { PlatformAdapter } from '../types.js';

export const workdayAdapter: PlatformAdapter = {
  id: 'workday',
  name: 'Workday',
  matches(url: string, doc: Document) {
    return (
      /myworkdayjobs\.com|workday\.com/i.test(url) ||
      Boolean(doc.querySelector('[data-automation-id="applyFlowPage"], [data-automation-id="jobPostingHeader"]'))
    );
  },
  extractJobContext(_url: string, doc: Document) {
    const jobTitle =
      doc.querySelector('[data-automation-id="jobPostingHeader"], h1, h2')?.textContent?.trim() ||
      doc.title ||
      undefined;
    return { jobTitle };
  },
  getFieldHints: () => [
    {
      key: 'firstName',
      selectors: ['input[data-automation-id="legalNameSection_firstName"]', 'input[data-automation-id*="firstName" i]'],
      confidenceBoost: 0.8,
    },
    {
      key: 'lastName',
      selectors: ['input[data-automation-id="legalNameSection_lastName"]', 'input[data-automation-id*="lastName" i]'],
      confidenceBoost: 0.8,
    },
    {
      key: 'email',
      selectors: ['input[data-automation-id="email"]'],
      confidenceBoost: 0.8,
    },
    {
      key: 'phone',
      selectors: ['input[data-automation-id="phone-number"]'],
      confidenceBoost: 0.8,
    },
    {
      key: 'fullAddress',
      selectors: ['input[data-automation-id="addressSection_addressLine1"]'],
      confidenceBoost: 0.75,
    },
    {
      key: 'currentCity',
      selectors: ['input[data-automation-id="addressSection_city"]'],
      confidenceBoost: 0.75,
    },
    {
      key: 'postalCode',
      selectors: ['input[data-automation-id="addressSection_postalCode"]'],
      confidenceBoost: 0.75,
    },
    {
      key: 'linkedinUrl',
      selectors: ['input[data-automation-id="linkedinQuestion"]'],
      confidenceBoost: 0.8,
    },
  ],
  getResumeInputSelectors: () => [
    'input[type="file"][data-automation-id="file-upload-input-ref"]',
    'input[type="file"][data-automation-id*="resume" i]',
    'input[type="file"]',
  ],
  getFormRootSelectors: () => ['[data-automation-id="applyFlowPage"]', 'form'],
};
