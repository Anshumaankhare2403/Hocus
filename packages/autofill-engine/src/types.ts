import type { AutofillFieldKey, PlatformId } from '@autoapply/shared-types';

export type FormControlElement =
  | HTMLInputElement
  | HTMLTextAreaElement
  | HTMLSelectElement;

export interface AdapterFieldHint {
  key: AutofillFieldKey;
  selectors: string[];
  confidenceBoost?: number;
}

export interface PlatformAdapter {
  id: PlatformId;
  name: string;
  matches(url: string, doc: Document): boolean;
  extractJobContext(url: string, doc: Document): {
    jobTitle?: string;
    companyName?: string;
  };
  getFieldHints(): AdapterFieldHint[];
  getResumeInputSelectors(): string[];
  getFormRootSelectors(): string[];
}

export interface ResumeFileInputPayload {
  filename: string;
  mimeType: string;
  bytes: Uint8Array;
}

export interface AutofillExecutionOptions {
  confidenceThreshold?: number;
  highlightFields?: boolean;
  resumeFile?: ResumeFileInputPayload | null;
}
