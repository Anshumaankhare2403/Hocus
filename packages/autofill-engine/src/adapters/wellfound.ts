import type { PlatformAdapter } from '../types.js';

export const wellfoundAdapter: PlatformAdapter = {
  id: 'wellfound',
  name: 'Wellfound',
  matches(url: string, doc: Document) {
    return (
      /wellfound\.com|angel\.co/i.test(url) ||
      Boolean(doc.querySelector('[data-test="JobApplicationModal"], [data-test="ApplicationForm"]'))
    );
  },
  extractJobContext(_url: string, doc: Document) {
    const jobTitle =
      doc.querySelector('[data-test="JobTitle"], h1, h2')?.textContent?.trim() ||
      doc.title.replace(/\s*\|\s*Wellfound.*$/i, '').trim() ||
      undefined;
    const companyName =
      doc.querySelector('[data-test="StartupName"], [data-test="CompanyName"]')?.textContent?.trim() ||
      undefined;
    return { jobTitle, companyName };
  },
  getFieldHints: () => [
    { key: 'fullName', selectors: ['input[name="user[name]"]', 'input[name="name"]'], confidenceBoost: 0.65 },
    { key: 'email', selectors: ['input[name="user[email]"]', 'input[name="email"]'], confidenceBoost: 0.65 },
    { key: 'linkedinUrl', selectors: ['input[name*="linkedin" i]'], confidenceBoost: 0.6 },
    { key: 'githubUrl', selectors: ['input[name*="github" i]'], confidenceBoost: 0.6 },
    { key: 'portfolioUrl', selectors: ['input[name*="website" i]', 'input[name*="portfolio" i]'], confidenceBoost: 0.55 },
  ],
  getResumeInputSelectors: () => [
    'input[type="file"][name*="resume" i]',
    '[data-test="ResumeUpload"] input[type="file"]',
    'input[type="file"]',
  ],
  getFormRootSelectors: () => ['[data-test="JobApplicationModal"]', '[data-test="ApplicationForm"]', 'form'],
};
