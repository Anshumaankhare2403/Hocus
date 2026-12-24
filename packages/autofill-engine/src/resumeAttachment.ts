import type { ResumeAttachResult } from '@autoapply/shared-types';
import { resolveFieldLabel } from './fieldMatcher.js';
import type { PlatformAdapter, ResumeFileInputPayload } from './types.js';

const NON_RESUME_FILE_PATTERN =
  /\b(cover[\s_-]*letter|photo|avatar|headshot|transcript|portfolio[\s_-]*pdf|signature|id[\s_-]*card|passport)\b/i;

const RESUME_FILE_PATTERN = /\b(resume|cv|curriculum[\s_-]*vitae)\b/i;

function isAcceptCompatible(acceptAttr: string, filename: string, mimeType: string): boolean {
  if (!acceptAttr.trim()) return true;
  const accepted = acceptAttr
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (accepted.length === 0) return true;

  const lowerName = filename.toLowerCase();
  const ext = lowerName.endsWith('.docx') ? '.docx' : lowerName.endsWith('.pdf') ? '.pdf' : '';
  const lowerMime = mimeType.toLowerCase();

  return accepted.some((rule) => {
    if (rule === '*/*') return true;
    if (rule === ext) return true;
    if (rule === lowerMime) return true;
    if (rule === 'application/*' && lowerMime.startsWith('application/')) return true;
    if (ext === '.docx' && rule === '.doc') return false;
    return false;
  });
}

function findResumeFileInput(
  doc: Document,
  adapter: PlatformAdapter
): { input: HTMLInputElement | null; totalInputs: number } {
  const allFileInputs = Array.from(doc.querySelectorAll<HTMLInputElement>('input[type="file"]')).filter(
    (el) => !el.disabled
  );

  if (allFileInputs.length === 0) {
    return { input: null, totalInputs: 0 };
  }

  // 1. Check explicit adapter selectors first
  for (const selector of adapter.getResumeInputSelectors()) {
    try {
      const candidate = doc.querySelector<HTMLInputElement>(selector);
      if (candidate && !candidate.disabled) {
        const label = resolveFieldLabel(candidate, doc);
        const context = `${label} ${candidate.name} ${candidate.id}`.trim();
        if (!NON_RESUME_FILE_PATTERN.test(context)) {
          return { input: candidate, totalInputs: allFileInputs.length };
        }
      }
    } catch {
      // ignore selector errors
    }
  }

  // 2. Score file inputs to distinguish Resume/CV from Cover Letter / Photo
  let bestInput: HTMLInputElement | null = null;
  let bestScore = -1;

  for (const el of allFileInputs) {
    const label = resolveFieldLabel(el, doc);
    const accept = el.getAttribute('accept') || '';
    const parentText = el.parentElement?.textContent?.slice(0, 140) || '';
    const context = `${label} ${el.name} ${el.id} ${el.getAttribute('aria-label') || ''} ${parentText}`;

    if (NON_RESUME_FILE_PATTERN.test(context) && !RESUME_FILE_PATTERN.test(context)) {
      continue;
    }

    let score = 0;
    if (RESUME_FILE_PATTERN.test(context)) score += 50;
    if (/pdf|docx|wordprocessingml/i.test(accept)) score += 20;
    if (allFileInputs.length === 1) score += 10;

    if (score > bestScore) {
      bestScore = score;
      bestInput = el;
    }
  }

  return {
    input: bestScore >= 10 ? bestInput : null,
    totalInputs: allFileInputs.length,
  };
}

export function attachResumeToForm(
  doc: Document,
  adapter: PlatformAdapter,
  resumeFile?: ResumeFileInputPayload | null,
  highlightFields = true
): ResumeAttachResult {
  const { input, totalInputs } = findResumeFileInput(doc, adapter);

  if (!resumeFile) {
    return {
      attempted: false,
      attached: false,
      fileInputCount: totalInputs,
      manualRequired: totalInputs > 0,
      blockedReason: totalInputs > 0 ? 'No resume selected for attachment.' : undefined,
    };
  }

  if (!input) {
    const hasIframes = doc.querySelectorAll('iframe').length > 0;
    return {
      attempted: false,
      attached: false,
      fileInputCount: totalInputs,
      filename: resumeFile.filename,
      manualRequired: totalInputs > 0 || hasIframes,
      blockedReason:
        totalInputs > 0
          ? 'Could not confirm which file input is for your resume. Please upload manually.'
          : hasIframes
            ? 'Resume upload may reside inside an external iframe; upload manually if needed.'
            : undefined,
    };
  }

  const acceptAttr = input.getAttribute('accept') || '';
  if (!isAcceptCompatible(acceptAttr, resumeFile.filename, resumeFile.mimeType)) {
    return {
      attempted: true,
      attached: false,
      fileInputCount: totalInputs,
      filename: resumeFile.filename,
      manualRequired: true,
      blockedReason: `Site only accepts "${acceptAttr}" and selected file is "${resumeFile.filename}".`,
    };
  }

  const win = doc.defaultView || (typeof window !== 'undefined' ? window : null);
  const DataTransferCtor = (win as unknown as { DataTransfer?: typeof DataTransfer })?.DataTransfer;
  const FileCtor = (win as unknown as { File?: typeof File })?.File || globalThis.File;

  if (!DataTransferCtor || !FileCtor) {
    return {
      attempted: true,
      attached: false,
      fileInputCount: totalInputs,
      filename: resumeFile.filename,
      manualRequired: true,
      blockedReason: 'Browser DataTransfer/File API is unavailable; please upload manually.',
    };
  }

  try {
    const copy = new Uint8Array(resumeFile.bytes.length);
    copy.set(resumeFile.bytes);
    const file = new FileCtor([copy], resumeFile.filename, {
      type: resumeFile.mimeType,
      lastModified: Date.now(),
    });
    const dt = new DataTransferCtor();
    dt.items.add(file);

    input.files = dt.files;

    const EventCtor = (win as unknown as { Event?: typeof Event })?.Event || Event;
    input.dispatchEvent(new EventCtor('input', { bubbles: true }));
    input.dispatchEvent(new EventCtor('change', { bubbles: true }));

    const attached = Boolean(
      input.files && input.files.length > 0 && input.files[0]?.name === resumeFile.filename
    );

    if (highlightFields) {
      const targetVisual = input.parentElement && input.style.display === 'none'
        ? input.parentElement
        : input;
      targetVisual.style.outline = attached ? '2px solid #16a34a' : '2px solid #d97706';
      targetVisual.setAttribute(
        'data-autoapply-resume-status',
        attached ? 'attached' : 'manual-required'
      );
    }

    return {
      attempted: true,
      attached,
      fileInputCount: totalInputs,
      filename: resumeFile.filename,
      manualRequired: !attached,
      blockedReason: attached
        ? undefined
        : 'Website prevented programmatic file input assignment. Please attach manually.',
    };
  } catch (err) {
    return {
      attempted: true,
      attached: false,
      fileInputCount: totalInputs,
      filename: resumeFile.filename,
      manualRequired: true,
      blockedReason:
        err instanceof Error
          ? `Browser security restriction prevented file assignment (${err.message}). Upload manually.`
          : 'Unable to attach file programmatically; upload manually.',
    };
  }
}
