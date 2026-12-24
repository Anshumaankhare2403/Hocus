import type { PlatformAdapter } from '../types.js';

export const genericAdapter: PlatformAdapter = {
  id: 'generic',
  name: 'Standard HTML / Career Portal',
  matches: () => true,
  extractJobContext(_url: string, doc: Document) {
    const h1 = doc.querySelector('h1')?.textContent?.trim();
    const title = h1 || doc.title || undefined;
    const ogSite = doc
      .querySelector('meta[property="og:site_name"]')
      ?.getAttribute('content')
      ?.trim();
    return {
      jobTitle: title?.slice(0, 140),
      companyName: ogSite || undefined,
    };
  },
  getFieldHints: () => [
    { key: 'firstName', selectors: ['input[autocomplete="given-name"]', 'input[name*="first" i]'], confidenceBoost: 0.45 },
    { key: 'lastName', selectors: ['input[autocomplete="family-name"]', 'input[name*="last" i]'], confidenceBoost: 0.45 },
    { key: 'email', selectors: ['input[type="email"]', 'input[autocomplete="email"]'], confidenceBoost: 0.45 },
    { key: 'phone', selectors: ['input[type="tel"]', 'input[autocomplete="tel"]'], confidenceBoost: 0.45 },
  ],
  getResumeInputSelectors: () => [
    'input[type="file"][name*="resume" i]',
    'input[type="file"][name*="cv" i]',
    'input[type="file"][id*="resume" i]',
    'input[type="file"][accept*="pdf" i]',
    'input[type="file"]',
  ],
  getFormRootSelectors: () => ['form', 'main', 'body'],
};
