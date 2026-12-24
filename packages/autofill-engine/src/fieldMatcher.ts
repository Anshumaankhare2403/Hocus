import type { AutofillFieldKey, DetectedField } from '@autoapply/shared-types';
import type { AdapterFieldHint, FormControlElement } from './types.js';

const SKIP_TYPES = new Set([
  'hidden',
  'submit',
  'button',
  'reset',
  'image',
  'password',
]);

const SENSITIVE_OR_CAPTCHA_PATTERN =
  /\b(captcha|recaptcha|hcaptcha|turnstile|g-recaptcha|otp|one[- ]time|passcode|ssn|social\s*security|credit\s*card|cvv|routing\s*number)\b/i;

const NEGATIVE_CONTEXT_PATTERN =
  /\b(recruiter|referr(?:er|al)|emergency|supervisor|manager\s*name|reference|sponsor|company\s*email|company\s*phone)\b/i;

interface FieldSignalRule {
  key: AutofillFieldKey;
  autocomplete?: string[];
  inputTypes?: string[];
  strongPattern: RegExp;
  weakPattern?: RegExp;
  antiPattern?: RegExp;
}

const FIELD_RULES: FieldSignalRule[] = [
  {
    key: 'firstName',
    autocomplete: ['given-name'],
    strongPattern: /\b(first[\s_-]*name|given[\s_-]*name|fname)\b/i,
    antiPattern: /\b(last|family|surname|middle|company|recruiter)\b/i,
  },
  {
    key: 'lastName',
    autocomplete: ['family-name'],
    strongPattern: /\b(last[\s_-]*name|family[\s_-]*name|surname|lname)\b/i,
    antiPattern: /\b(first|given|middle|company|recruiter)\b/i,
  },
  {
    key: 'fullName',
    autocomplete: ['name'],
    strongPattern: /\b(full[\s_-]*name|your[\s_-]*name|candidate[\s_-]*name|applicant[\s_-]*name|^name$|user[\s\[\]]*name)\b/i,
    weakPattern: /\bname\b/i,
    antiPattern: /\b(first|last|middle|company|employer|university|college|school|username|user[\s_-]*id|file|project|recruiter)\b/i,
  },
  {
    key: 'email',
    autocomplete: ['email'],
    inputTypes: ['email'],
    strongPattern: /\b(e[- ]?mail|email[\s_-]*address)\b/i,
    antiPattern: /\b(recruiter|manager|reference|company|secondary|confirm)\b/i,
  },
  {
    key: 'alternatePhone',
    strongPattern: /\b(alt(?:ernate)?[\s_-]*(?:phone|mobile|tel)|secondary[\s_-]*(?:phone|mobile))\b/i,
  },
  {
    key: 'phone',
    autocomplete: ['tel', 'tel-national'],
    inputTypes: ['tel'],
    strongPattern: /\b(phone|mobile|telephone|contact[\s_-]*number|cell)\b/i,
    antiPattern: /\b(alt(?:ernate)?|secondary|emergency|recruiter|company)\b/i,
  },
  {
    key: 'dateOfBirth',
    autocomplete: ['bday'],
    strongPattern: /\b(date[\s_-]*of[\s_-]*birth|birth[\s_-]*date|dob)\b/i,
  },
  {
    key: 'gender',
    autocomplete: ['sex'],
    strongPattern: /\b(gender|sex)\b/i,
  },
  {
    key: 'linkedinUrl',
    strongPattern: /linkedin/i,
  },
  {
    key: 'githubUrl',
    strongPattern: /github/i,
  },
  {
    key: 'portfolioUrl',
    autocomplete: ['url'],
    strongPattern: /\b(portfolio|personal[\s_-]*website|website[\s_-]*url|homepage|blog)\b/i,
    antiPattern: /\b(linkedin|github|company)\b/i,
  },
  {
    key: 'postalCode',
    autocomplete: ['postal-code'],
    strongPattern: /\b(postal[\s_-]*code|zip[\s_-]*code|pin[\s_-]*code|postcode)\b/i,
  },
  {
    key: 'currentCity',
    autocomplete: ['address-level2'],
    strongPattern: /\b(city|town|location[\s_-]*city|current[\s_-]*city)\b/i,
  },
  {
    key: 'state',
    autocomplete: ['address-level1'],
    strongPattern: /\b(state|province|region)\b/i,
    antiPattern: /\b(statement|united\s*states)\b/i,
  },
  {
    key: 'country',
    autocomplete: ['country', 'country-name'],
    strongPattern: /\b(country|nation)\b/i,
  },
  {
    key: 'fullAddress',
    autocomplete: ['street-address'],
    strongPattern: /\b(street[\s_-]*address|full[\s_-]*address|mailing[\s_-]*address|residential[\s_-]*address|^address$)\b/i,
    antiPattern: /\b(email|ip|web|url|linkedin|github)\b/i,
  },
  {
    key: 'university',
    strongPattern: /\b(university|college|institution|school[\s_-]*name|alma[\s_-]*mater)\b/i,
  },
  {
    key: 'degree',
    strongPattern: /\b(degree|qualification|education[\s_-]*level)\b/i,
  },
  {
    key: 'specialization',
    strongPattern: /\b(major|specialization|field[\s_-]*of[\s_-]*study|discipline|branch|stream)\b/i,
  },
  {
    key: 'graduationYear',
    strongPattern: /\b(graduation[\s_-]*year|grad[\s_-]*year|passing[\s_-]*year|year[\s_-]*of[\s_-]*completion)\b/i,
  },
  {
    key: 'cgpa',
    strongPattern: /\b(cgpa|gpa|grade[\s_-]*point|percentage|marks)\b/i,
  },
  {
    key: 'companyName',
    autocomplete: ['organization'],
    strongPattern: /\b(current[\s_-]*company|company[\s_-]*name|employer|organization)\b/i,
  },
  {
    key: 'jobTitle',
    autocomplete: ['organization-title'],
    strongPattern: /\b(current[\s_-]*(?:title|role|position|designation)|job[\s_-]*title)\b/i,
  },
  {
    key: 'experienceSummary',
    strongPattern: /\b(work[\s_-]*experience|experience[\s_-]*summary|cover[\s_-]*letter|summary|about[\s_-]*yourself|bio)\b/i,
  },
  {
    key: 'skills',
    strongPattern: /\b(skills|technical[\s_-]*skills|technologies|key[\s_-]*skills|tech[\s_-]*stack)\b/i,
  },
  {
    key: 'resumeFile',
    inputTypes: ['file'],
    strongPattern: /\b(resume|cv|curriculum[\s_-]*vitae)\b/i,
    antiPattern: /\b(cover[\s_-]*letter|photo|avatar|transcript|id[\s_-]*proof)\b/i,
  },
];

export function buildCssSelector(el: Element): string {
  const htmlEl = el as HTMLElement;
  const cssEscape = el.ownerDocument?.defaultView?.CSS?.escape;
  if (htmlEl.id) {
    return `#${cssEscape ? cssEscape(htmlEl.id) : htmlEl.id.replace(/([^\w-])/g, '\\$1')}`;
  }
  const name = el.getAttribute('name');
  const tag = el.tagName.toLowerCase();
  if (name) {
    const escaped = name.replace(/"/g, '\\"');
    return `${tag}[name="${escaped}"]`;
  }
  const dataAuto =
    el.getAttribute('data-automation-id') ||
    el.getAttribute('data-qa') ||
    el.getAttribute('data-testid');
  if (dataAuto) {
    const attr = el.getAttribute('data-automation-id')
      ? 'data-automation-id'
      : el.getAttribute('data-qa')
        ? 'data-qa'
        : 'data-testid';
    return `${tag}[${attr}="${dataAuto.replace(/"/g, '\\"')}"]`;
  }

  const parts: string[] = [];
  let current: Element | null = el;
  while (current && current.nodeType === 1 && parts.length < 4) {
    const parent: Element | null = current.parentElement;
    if (!parent) {
      parts.unshift(current.tagName.toLowerCase());
      break;
    }
    const siblings = Array.from(parent.children).filter(
      (c) => c.tagName === current!.tagName
    );
    const idx = siblings.indexOf(current) + 1;
    parts.unshift(
      siblings.length > 1
        ? `${current.tagName.toLowerCase()}:nth-of-type(${idx})`
        : current.tagName.toLowerCase()
    );
    current = parent;
  }
  return parts.join(' > ');
}

export function resolveFieldLabel(el: FormControlElement, doc: Document): string {
  if (el.id) {
    try {
      const explicitLabel = doc.querySelector(`label[for="${el.id.replace(/"/g, '\\"')}"]`);
      if (explicitLabel?.textContent?.trim()) {
        return explicitLabel.textContent.replace(/\s+/g, ' ').trim();
      }
    } catch {
      // ignore selector escape edge cases
    }
  }

  const wrappingLabel = el.closest('label');
  if (wrappingLabel?.textContent?.trim()) {
    return wrappingLabel.textContent.replace(/\s+/g, ' ').trim();
  }

  const ariaLabel = el.getAttribute('aria-label');
  if (ariaLabel?.trim()) return ariaLabel.trim();

  const labelledBy = el.getAttribute('aria-labelledby');
  if (labelledBy) {
    const text = labelledBy
      .split(/\s+/)
      .map((id) => doc.getElementById(id)?.textContent?.trim() || '')
      .filter(Boolean)
      .join(' ');
    if (text) return text;
  }

  const dataLabel = el.getAttribute('data-label');
  if (dataLabel?.trim()) return dataLabel.trim();

  // Check previous sibling or parent container label elements
  const prev = el.previousElementSibling;
  if (prev && ['LABEL', 'SPAN', 'DIV', 'P'].includes(prev.tagName) && prev.textContent?.trim()) {
    const txt = prev.textContent.replace(/\s+/g, ' ').trim();
    if (txt.length <= 80) return txt;
  }

  const container = el.closest('.field, .form-group, .form-field, [data-field], fieldset');
  if (container) {
    const lbl = container.querySelector('label, legend, .label, .field-label');
    if (lbl?.textContent?.trim()) {
      return lbl.textContent.replace(/\s+/g, ' ').trim();
    }
  }

  const placeholder = el.getAttribute('placeholder');
  if (placeholder?.trim()) return placeholder.trim();

  return el.getAttribute('name') || el.id || '';
}

function isElementVisible(el: HTMLElement): boolean {
  if (el.getAttribute('aria-hidden') === 'true') return false;
  if (el.style?.display === 'none' || el.style?.visibility === 'hidden') return false;
  return true;
}

export function detectAndMatchFields(
  doc: Document,
  hints: AdapterFieldHint[] = [],
  confidenceThreshold = 0.65,
  rootElement: ParentNode = doc
): DetectedField[] {
  const controls = Array.from(
    rootElement.querySelectorAll<FormControlElement>('input, textarea, select')
  );

  // Build hint element map once
  const hintedMap = new Map<Element, Array<{ key: AutofillFieldKey; boost: number }>>();
  for (const hint of hints) {
    for (const selector of hint.selectors) {
      try {
        const matched = rootElement.querySelectorAll(selector);
        matched.forEach((el) => {
          const list = hintedMap.get(el) || [];
          list.push({ key: hint.key, boost: hint.confidenceBoost ?? 0.55 });
          hintedMap.set(el, list);
        });
      } catch {
        // Ignore invalid CSS selector from adapter gracefully
      }
    }
  }

  const detected: DetectedField[] = [];
  const seenSelectors = new Set<string>();

  for (const el of controls) {
    const tagName = el.tagName.toLowerCase();
    const isInputTag = tagName === 'input';
    const inputType = isInputTag
      ? ((el as HTMLInputElement).type || 'text').toLowerCase()
      : tagName;

    if (SKIP_TYPES.has(inputType)) continue;
    if (el.disabled || (isInputTag && (el as HTMLInputElement).readOnly)) continue;
    if (inputType !== 'file' && !isElementVisible(el)) continue;

    const label = resolveFieldLabel(el, doc);
    const name = el.getAttribute('name') || '';
    const placeholder = el.getAttribute('placeholder') || '';
    const ariaLabel = el.getAttribute('aria-label') || '';
    const autocomplete = (el.getAttribute('autocomplete') || '').toLowerCase();
    const dataAttrs = [
      el.getAttribute('data-automation-id') || '',
      el.getAttribute('data-qa') || '',
      el.getAttribute('data-testid') || '',
      el.getAttribute('data-field') || '',
    ].join(' ');

    const normalizedAttrText = `${name} ${el.id} ${dataAttrs}`
      .replace(/[_\-\[\].]+/g, ' ')
      .trim();
    const combinedText = `${label} ${placeholder} ${ariaLabel} ${normalizedAttrText}`.trim();

    // Never touch CAPTCHA, OTP, or sensitive verification fields
    if (SENSITIVE_OR_CAPTCHA_PATTERN.test(combinedText)) continue;

    let selector = buildCssSelector(el);
    if (seenSelectors.has(selector)) {
      selector = `${selector}[data-aa-idx="${detected.length}"]`;
      el.setAttribute('data-aa-idx', String(detected.length));
    }
    seenSelectors.add(selector);

    const isNegativeContext = NEGATIVE_CONTEXT_PATTERN.test(combinedText);
    const elementHints = hintedMap.get(el) || [];

    const scores: Array<{ key: AutofillFieldKey; score: number; reason: string }> = [];

    for (const rule of FIELD_RULES) {
      if (inputType === 'file' && rule.key !== 'resumeFile') continue;
      if (rule.key === 'resumeFile' && inputType !== 'file') continue;

      let score = 0;
      const reasons: string[] = [];

      const matchingHint = elementHints.find((h) => h.key === rule.key);
      if (matchingHint) {
        score += matchingHint.boost;
        reasons.push('adapter-selector');
      }

      if (rule.autocomplete && autocomplete && rule.autocomplete.includes(autocomplete)) {
        score += 0.85;
        reasons.push(`autocomplete:${autocomplete}`);
      }

      if (rule.inputTypes && rule.inputTypes.includes(inputType)) {
        score += inputType === 'file' ? 0.55 : 0.45;
        reasons.push(`type:${inputType}`);
      }

      if (rule.strongPattern.test(label) || rule.strongPattern.test(ariaLabel)) {
        score += 0.72;
        reasons.push('label-match');
      } else if (rule.strongPattern.test(placeholder)) {
        score += 0.68;
        reasons.push('placeholder-match');
      } else if (rule.strongPattern.test(normalizedAttrText)) {
        score += 0.66;
        reasons.push('attribute-match');
      } else if (rule.weakPattern && rule.weakPattern.test(combinedText)) {
        score += 0.38;
        reasons.push('weak-match');
      }

      if (rule.antiPattern && rule.antiPattern.test(combinedText)) {
        score -= 0.55;
      }

      if (
        isNegativeContext &&
        (rule.key === 'fullName' || rule.key === 'email' || rule.key === 'phone')
      ) {
        score -= 0.6;
      }

      if (score > 0) {
        scores.push({
          key: rule.key,
          score: Math.min(1, Math.max(0, Number(score.toFixed(2)))),
          reason: reasons.join('+') || 'heuristic',
        });
      }
    }

    scores.sort((a, b) => b.score - a.score);
    const top = scores[0];
    const second = scores[1];
    const isAmbiguous =
      top && second && top.score - second.score < 0.08 && second.score >= confidenceThreshold;

    const mappedKey: AutofillFieldKey =
      top && top.score >= confidenceThreshold && !isAmbiguous ? top.key : 'unknown';

    detected.push({
      selector,
      elementId: el.id || undefined,
      name: name || undefined,
      tagName,
      inputType,
      label: label || name || el.id || tagName,
      placeholder: placeholder || undefined,
      ariaLabel: ariaLabel || undefined,
      required:
        el.required || el.getAttribute('aria-required') === 'true',
      mappedKey,
      confidence: top?.score ?? 0,
      matchReason: isAmbiguous ? 'ambiguous-tie' : top?.reason || 'unmatched',
      currentValue:
        isInputTag && (inputType === 'checkbox' || inputType === 'radio')
          ? String((el as HTMLInputElement).checked)
          : el.value,
    });
  }

  return detected;
}
