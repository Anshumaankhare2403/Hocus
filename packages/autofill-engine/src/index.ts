import type {
  AutofillRunReport,
  DetectedField,
  ExtensionBundle,
  ResumeMetadata,
  ResumeSelectionRecommendation,
} from '@autoapply/shared-types';
import { detectPlatformAdapter } from './adapters/registry.js';
import { genericAdapter } from './adapters/generic.js';
import { fillDetectedFields, observeDynamicForms, resolveProfileValue } from './domFiller.js';
import { detectAndMatchFields } from './fieldMatcher.js';
import { attachResumeToForm } from './resumeAttachment.js';
import { selectBestResume } from './resumeSelector.js';
import type { AutofillExecutionOptions, PlatformAdapter } from './types.js';

export type {
  AdapterFieldHint,
  AutofillExecutionOptions,
  FormControlElement,
  PlatformAdapter,
  ResumeFileInputPayload,
} from './types.js';
export { detectAndMatchFields, resolveFieldLabel, buildCssSelector } from './fieldMatcher.js';
export { fillDetectedFields, observeDynamicForms, resolveProfileValue } from './domFiller.js';
export { selectBestResume } from './resumeSelector.js';
export { attachResumeToForm } from './resumeAttachment.js';
export { genericAdapter } from './adapters/generic.js';
export { linkedinAdapter } from './adapters/linkedin.js';
export { indeedAdapter } from './adapters/indeed.js';
export { naukriAdapter } from './adapters/naukri.js';
export { internshalaAdapter } from './adapters/internshala.js';
export { wellfoundAdapter } from './adapters/wellfound.js';
export { greenhouseAdapter } from './adapters/greenhouse.js';
export { leverAdapter } from './adapters/lever.js';
export { workdayAdapter } from './adapters/workday.js';
export { detectPlatformAdapter, PLATFORM_ADAPTERS } from './adapters/registry.js';

export function scanFormWithAdapter(
  doc: Document,
  url: string,
  adapter: PlatformAdapter = detectPlatformAdapter(url, doc),
  resumes: ResumeMetadata[] = [],
  confidenceThreshold = 0.65
) {
  const jobContext = adapter.extractJobContext(url, doc);
  const fields = detectAndMatchFields(
    doc,
    adapter.getFieldHints(),
    confidenceThreshold,
    doc
  );
  const bodySnippet = doc.body?.textContent?.slice(0, 1500) || '';
  const recommendation =
    resumes.length > 0
      ? selectBestResume(resumes, {
          jobTitle: jobContext.jobTitle,
          pageTitle: doc.title,
          url,
          bodySnippet,
        })
      : null;

  return {
    platform: adapter.id,
    fields,
    jobContext,
    recommendation,
  };
}

export function executeAutofillWithAdapter(
  doc: Document,
  url: string,
  bundle: ExtensionBundle,
  adapter: PlatformAdapter = detectPlatformAdapter(url, doc),
  options: AutofillExecutionOptions = {}
): AutofillRunReport {
  const threshold = options.confidenceThreshold ?? 0.65;
  const { fields, jobContext } = scanFormWithAdapter(
    doc,
    url,
    adapter,
    bundle.resumes,
    threshold
  );

  const outcomes = fillDetectedFields(doc, fields, bundle, {
    confidenceThreshold: threshold,
    highlightFields: options.highlightFields ?? true,
  });

  const resumeAttach = attachResumeToForm(
    doc,
    adapter,
    options.resumeFile,
    options.highlightFields ?? true
  );

  const filledCount = outcomes.filter((o) => o.status === 'filled').length;
  const manualAttentionCount = outcomes.filter(
    (o) => o.status === 'manual_attention' || o.status === 'error'
  ).length;

  return {
    platform: adapter.id,
    pageUrl: url,
    pageTitle: doc.title || '',
    jobTitleGuess: jobContext.jobTitle,
    companyNameGuess: jobContext.companyName,
    totalDetected: fields.length,
    filledCount,
    manualAttentionCount,
    fields: outcomes,
    resumeAttach,
    executedAt: new Date().toISOString(),
  };
}
