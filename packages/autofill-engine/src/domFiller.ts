import type {
  AutofillFieldKey,
  AutofillFieldOutcome,
  DetectedField,
  ExtensionBundle,
} from '@autoapply/shared-types';
import type { FormControlElement } from './types.js';

export function resolveProfileValue(
  key: AutofillFieldKey,
  bundle: ExtensionBundle
): string | undefined {
  const p = bundle.profile;
  const primaryEdu = bundle.education[0];
  const latestExp = bundle.experience[0];

  switch (key) {
    case 'firstName':
      return p?.firstName || undefined;
    case 'lastName':
      return p?.lastName || undefined;
    case 'fullName':
      return p?.fullName || (p ? `${p.firstName} ${p.lastName}`.trim() : undefined);
    case 'email':
      return p?.email || undefined;
    case 'phone':
      return p?.phone || undefined;
    case 'alternatePhone':
      return p?.alternatePhone || undefined;
    case 'dateOfBirth':
      return p?.dateOfBirth || undefined;
    case 'gender':
      return p?.gender || undefined;
    case 'fullAddress':
      return p?.fullAddress || undefined;
    case 'currentCity':
      return p?.currentCity || undefined;
    case 'state':
      return p?.state || undefined;
    case 'country':
      return p?.country || undefined;
    case 'postalCode':
      return p?.postalCode || undefined;
    case 'linkedinUrl':
      return p?.linkedinUrl || undefined;
    case 'githubUrl':
      return p?.githubUrl || undefined;
    case 'portfolioUrl':
      return p?.portfolioUrl || undefined;
    case 'university':
      return primaryEdu?.institution || undefined;
    case 'degree':
      return primaryEdu?.degree || undefined;
    case 'specialization':
      return primaryEdu?.specialization || undefined;
    case 'graduationYear':
      return primaryEdu?.graduationYear ? String(primaryEdu.graduationYear) : undefined;
    case 'cgpa':
      return primaryEdu?.score || undefined;
    case 'companyName':
      return latestExp?.companyName || undefined;
    case 'jobTitle':
      return latestExp?.jobTitle || p?.headline || undefined;
    case 'experienceSummary': {
      if (p?.summary) return p.summary;
      if (!latestExp) return undefined;
      return `${latestExp.jobTitle} at ${latestExp.companyName}. ${latestExp.jobDescription}`.trim();
    }
    case 'skills': {
      if (!bundle.skills.length) return undefined;
      return bundle.skills.map((s) => s.name).join(', ');
    }
    default:
      return undefined;
  }
}

function setNativeControlValue(
  el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement,
  value: string
): void {
  const win = el.ownerDocument.defaultView;
  let prototype: object | null = null;
  if (win) {
    if (el instanceof win.HTMLInputElement) prototype = win.HTMLInputElement.prototype;
    else if (el instanceof win.HTMLTextAreaElement) prototype = win.HTMLTextAreaElement.prototype;
    else if (el instanceof win.HTMLSelectElement) prototype = win.HTMLSelectElement.prototype;
  }
  const descriptor = prototype ? Object.getOwnPropertyDescriptor(prototype, 'value') : undefined;
  if (descriptor?.set) {
    descriptor.set.call(el, value);
  } else {
    el.value = value;
  }
}

function dispatchControlEvents(el: Element): void {
  const win = el.ownerDocument.defaultView;
  const EventCtor = win?.Event || Event;
  el.dispatchEvent(new EventCtor('input', { bubbles: true }));
  el.dispatchEvent(new EventCtor('change', { bubbles: true }));
  el.dispatchEvent(new EventCtor('blur', { bubbles: true }));
}

const VALUE_ALIASES: Record<string, string[]> = {
  us: ['united states', 'usa', 'united states of america'],
  in: ['india'],
  uk: ['united kingdom', 'great britain', 'gb'],
  btech: ['b.tech', 'bachelor of technology', 'b.e.', 'bachelor of engineering'],
  bs: ['b.s.', 'b.sc', 'bachelor of science'],
  ms: ['m.s.', 'm.tech', 'master of science', 'master of technology'],
};

function matchSelectOption(select: HTMLSelectElement, targetValue: string): string | null {
  const needle = targetValue.trim().toLowerCase();
  if (!needle) return null;

  const options = Array.from(select.options).filter((o) => !o.disabled);

  // 1. Exact value or text match
  for (const opt of options) {
    if (
      opt.value.trim().toLowerCase() === needle ||
      opt.textContent?.trim().toLowerCase() === needle
    ) {
      return opt.value;
    }
  }

  // 2. Alias / abbreviation match
  const needleCompact = needle.replace(/[.\s]/g, '');
  for (const opt of options) {
    const val = opt.value.trim().toLowerCase();
    const txt = (opt.textContent || '').trim().toLowerCase();
    const txtCompact = txt.replace(/[.\s]/g, '');

    if (val && (txtCompact === needleCompact || val === needleCompact)) {
      return opt.value;
    }

    for (const [shortKey, aliases] of Object.entries(VALUE_ALIASES)) {
      const needleMatchesGroup = needle === shortKey || aliases.includes(needle);
      const optMatchesGroup =
        val === shortKey ||
        txt === shortKey ||
        aliases.includes(val) ||
        aliases.includes(txt);
      if (needleMatchesGroup && optMatchesGroup) {
        return opt.value;
      }
    }
  }

  // 3. Partial contains match when unambiguous (avoid placeholder option "")
  const partialMatches = options.filter((opt) => {
    if (!opt.value) return false;
    const txt = (opt.textContent || '').trim().toLowerCase();
    return txt.length >= 3 && (txt.includes(needle) || needle.includes(txt));
  });

  if (partialMatches.length === 1) {
    return partialMatches[0].value;
  }

  return null;
}

function applyHighlight(el: HTMLElement, status: 'filled' | 'attention', enabled: boolean): void {
  if (!enabled) return;
  if (status === 'filled') {
    el.style.outline = '2px solid #16a34a';
    el.style.outlineOffset = '1px';
    el.setAttribute('data-autoapply-status', 'filled');
  } else {
    el.style.outline = '2px solid #d97706';
    el.style.outlineOffset = '1px';
    el.setAttribute('data-autoapply-status', 'manual-attention');
  }
}

export function fillDetectedFields(
  doc: Document,
  detected: DetectedField[],
  bundle: ExtensionBundle,
  options: { confidenceThreshold?: number; highlightFields?: boolean } = {}
): AutofillFieldOutcome[] {
  const threshold = options.confidenceThreshold ?? 0.65;
  const highlight = options.highlightFields ?? true;
  const outcomes: AutofillFieldOutcome[] = [];

  for (const field of detected) {
    if (field.mappedKey === 'resumeFile') {
      continue; // Handled separately by resumeAttachment
    }

    const el = doc.querySelector<FormControlElement>(field.selector);
    if (!el) continue;

    if (field.mappedKey === 'unknown' || field.confidence < threshold) {
      if (field.required) {
        applyHighlight(el, 'attention', highlight);
        outcomes.push({
          selector: field.selector,
          label: field.label,
          mappedKey: field.mappedKey,
          confidence: field.confidence,
          status: 'manual_attention',
          reason: 'Required field could not be matched with sufficient confidence.',
        });
      } else {
        outcomes.push({
          selector: field.selector,
          label: field.label,
          mappedKey: field.mappedKey,
          confidence: field.confidence,
          status: 'skipped_low_confidence',
          reason: 'Skipped ambiguous or low-confidence field.',
        });
      }
      continue;
    }

    const targetValue = resolveProfileValue(field.mappedKey, bundle);
    if (!targetValue) {
      if (field.required) {
        applyHighlight(el, 'attention', highlight);
        outcomes.push({
          selector: field.selector,
          label: field.label,
          mappedKey: field.mappedKey,
          confidence: field.confidence,
          status: 'manual_attention',
          reason: 'No saved value in profile for this required field.',
        });
      } else {
        outcomes.push({
          selector: field.selector,
          label: field.label,
          mappedKey: field.mappedKey,
          confidence: field.confidence,
          status: 'skipped_missing_value',
          reason: 'No value saved in profile.',
        });
      }
      continue;
    }

    try {
      if (el.tagName === 'SELECT') {
        const selectEl = el as HTMLSelectElement;
        const matchedOpt = matchSelectOption(selectEl, targetValue);
        if (matchedOpt === null) {
          applyHighlight(el, 'attention', highlight);
          outcomes.push({
            selector: field.selector,
            label: field.label,
            mappedKey: field.mappedKey,
            confidence: field.confidence,
            status: 'manual_attention',
            reason: `No matching dropdown option for "${targetValue}".`,
          });
          continue;
        }
        setNativeControlValue(selectEl, matchedOpt);
        dispatchControlEvents(selectEl);
        applyHighlight(selectEl, 'filled', highlight);
        outcomes.push({
          selector: field.selector,
          label: field.label,
          mappedKey: field.mappedKey,
          confidence: field.confidence,
          status: 'filled',
        });
        continue;
      }

      if (el.tagName === 'INPUT' && (el as HTMLInputElement).type === 'radio') {
        const radioEl = el as HTMLInputElement;
        const radioVal = (radioEl.value || '').toLowerCase();
        const labelText = (radioEl.closest('label')?.textContent || '').toLowerCase();
        const targetLower = targetValue.toLowerCase();
        if (radioVal === targetLower || labelText.includes(targetLower)) {
          radioEl.checked = true;
          dispatchControlEvents(radioEl);
          applyHighlight(radioEl, 'filled', highlight);
          outcomes.push({
            selector: field.selector,
            label: field.label,
            mappedKey: field.mappedKey,
            confidence: field.confidence,
            status: 'filled',
          });
        }
        continue;
      }

      if (el.tagName === 'INPUT' && (el as HTMLInputElement).type === 'checkbox') {
        // Never blindly toggle checkboxes without explicit profile match
        applyHighlight(el, 'attention', highlight);
        outcomes.push({
          selector: field.selector,
          label: field.label,
          mappedKey: field.mappedKey,
          confidence: field.confidence,
          status: 'manual_attention',
          reason: 'Checkbox requires manual confirmation.',
        });
        continue;
      }

      setNativeControlValue(el, targetValue);
      dispatchControlEvents(el);
      applyHighlight(el, 'filled', highlight);
      outcomes.push({
        selector: field.selector,
        label: field.label,
        mappedKey: field.mappedKey,
        confidence: field.confidence,
        status: 'filled',
      });
    } catch (err) {
      applyHighlight(el, 'attention', highlight);
      outcomes.push({
        selector: field.selector,
        label: field.label,
        mappedKey: field.mappedKey,
        confidence: field.confidence,
        status: 'error',
        reason: err instanceof Error ? err.message : 'Unable to populate field',
      });
    }
  }

  return outcomes;
}

export function observeDynamicForms(
  root: Node,
  onFormMutation: () => void,
  debounceMs = 250
): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const win = root.ownerDocument?.defaultView || globalThis;
  const Observer = (win as unknown as { MutationObserver: typeof MutationObserver })
    .MutationObserver;

  const observer = new Observer((mutations) => {
    const hasRelevantNodes = mutations.some(
      (m) =>
        m.type === 'childList' &&
        Array.from(m.addedNodes).some(
          (node) =>
            node.nodeType === 1 &&
            ((node as Element).matches?.('input, select, textarea, form') ||
              Boolean((node as Element).querySelector?.('input, select, textarea')))
        )
    );
    if (!hasRelevantNodes) return;

    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      onFormMutation();
    }, debounceMs);
  });

  observer.observe(root, { childList: true, subtree: true });
  return () => {
    if (timer) clearTimeout(timer);
    observer.disconnect();
  };
}
