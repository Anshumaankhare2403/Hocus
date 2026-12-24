import type { PlatformAdapter } from '../types.js';

export const internshalaAdapter: PlatformAdapter = {
  id: 'internshala',
  name: 'Internshala',
  matches(url: string, doc: Document) {
    return (
      /internshala\.com/i.test(url) ||
      Boolean(doc.querySelector('.internship_apply_form, form[action*="internshala"]'))
    );
  },
  extractJobContext(_url: string, doc: Document) {
    const jobTitle =
      doc.querySelector('.profile_on_detail_page, .heading_4_5, h1')?.textContent?.trim() ||
      doc.title.replace(/\s*\|\s*Internshala.*$/i, '').trim() ||
      undefined;
    const companyName =
      doc.querySelector('.company_name, .link_display_like_text')?.textContent?.trim() ||
      undefined;
    return { jobTitle, companyName };
  },
  getFieldHints: () => [
    { key: 'fullName', selectors: ['input[name="full_name"]', 'input[name="name"]'], confidenceBoost: 0.6 },
    { key: 'email', selectors: ['input[name="email"]'], confidenceBoost: 0.6 },
    { key: 'phone', selectors: ['input[name="phone_primary"]', 'input[name="phone"]'], confidenceBoost: 0.65 },
    { key: 'currentCity', selectors: ['input[name="current_city"]'], confidenceBoost: 0.6 },
    { key: 'linkedinUrl', selectors: ['input[name*="linkedin" i]'], confidenceBoost: 0.6 },
    { key: 'githubUrl', selectors: ['input[name*="github" i]'], confidenceBoost: 0.6 },
    { key: 'portfolioUrl', selectors: ['input[name*="portfolio" i]', 'input[name*="work_sample" i]'], confidenceBoost: 0.55 },
  ],
  getResumeInputSelectors: () => [
    'input[type="file"][name*="resume" i]',
    '#custom_resume_upload',
    'input[type="file"]',
  ],
  getFormRootSelectors: () => ['#application_form', '.internship_apply_form', 'form'],
};
