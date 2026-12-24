import type { PlatformAdapter } from '../types.js';

export const naukriAdapter: PlatformAdapter = {
  id: 'naukri',
  name: 'Naukri',
  matches(url: string, doc: Document) {
    return (
      /naukri\.com/i.test(url) ||
      Boolean(doc.querySelector('#apply-form, .chatbot_Drawer, [class*="jd-header-title"]'))
    );
  },
  extractJobContext(_url: string, doc: Document) {
    const jobTitle =
      doc.querySelector('.jd-header-title, h1')?.textContent?.trim() ||
      doc.title.replace(/\s*-\s*Naukri.*$/i, '').trim() ||
      undefined;
    const companyName =
      doc.querySelector('.jd-header-comp-name a, .jd-header-comp-name')?.textContent?.trim() ||
      undefined;
    return { jobTitle, companyName };
  },
  getFieldHints: () => [
    { key: 'fullName', selectors: ['input[name="name"]', 'input[id*="name" i]'], confidenceBoost: 0.5 },
    { key: 'email', selectors: ['input[name="email"]', 'input[id*="email" i]'], confidenceBoost: 0.6 },
    { key: 'phone', selectors: ['input[name="mobile"]', 'input[id*="mobile" i]'], confidenceBoost: 0.6 },
    { key: 'currentCity', selectors: ['input[name="city"]', 'input[id*="city" i]'], confidenceBoost: 0.6 },
    { key: 'skills', selectors: ['input[name="skills"]', 'textarea[name*="skills" i]'], confidenceBoost: 0.6 },
  ],
  getResumeInputSelectors: () => [
    'input[type="file"]#attachCV',
    'input[type="file"][name*="cv" i]',
    'input[type="file"][name*="resume" i]',
    'input[type="file"]',
  ],
  getFormRootSelectors: () => ['#apply-form', '.chatbot_Drawer', 'form'],
};
