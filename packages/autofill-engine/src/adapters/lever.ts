import type { PlatformAdapter } from '../types.js';

export const leverAdapter: PlatformAdapter = {
  id: 'lever',
  name: 'Lever',
  matches(url: string, doc: Document) {
    return (
      /lever\.co/i.test(url) ||
      Boolean(doc.querySelector('.application-form, form[action*="lever.co"]'))
    );
  },
  extractJobContext(_url: string, doc: Document) {
    const jobTitle =
      doc.querySelector('.posting-headline h2, h1, h2')?.textContent?.trim() ||
      doc.title.split(' - ')[0]?.trim() ||
      undefined;
    const parts = doc.title.split(' - ');
    const companyName = parts.length > 1 ? parts[0].trim() : undefined;
    return { jobTitle, companyName };
  },
  getFieldHints: () => [
    { key: 'fullName', selectors: ['input[name="name"]'], confidenceBoost: 0.75 },
    { key: 'email', selectors: ['input[name="email"]'], confidenceBoost: 0.75 },
    { key: 'phone', selectors: ['input[name="phone"]'], confidenceBoost: 0.75 },
    { key: 'companyName', selectors: ['input[name="org"]'], confidenceBoost: 0.75 },
    { key: 'currentCity', selectors: ['input[name="location"]'], confidenceBoost: 0.6 },
    { key: 'linkedinUrl', selectors: ['input[name="urls[LinkedIn]"]'], confidenceBoost: 0.8 },
    { key: 'githubUrl', selectors: ['input[name="urls[GitHub]"]'], confidenceBoost: 0.8 },
    { key: 'portfolioUrl', selectors: ['input[name="urls[Portfolio]"]', 'input[name="urls[Website]"]'], confidenceBoost: 0.75 },
  ],
  getResumeInputSelectors: () => [
    'input[type="file"][name="resume"]',
    '.application-upload input[type="file"]',
    'input[type="file"]',
  ],
  getFormRootSelectors: () => ['.application-form', 'form'],
};
