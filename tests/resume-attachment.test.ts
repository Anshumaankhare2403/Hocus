import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import {
  attachResumeToForm,
  genericAdapter,
} from '../packages/autofill-engine/src/index.js';

function attachDataTransferPolyfill(dom: JSDOM) {
  const win = dom.window as unknown as Record<string, unknown>;
  class PolyfillDataTransfer {
    private fileArray: File[] = [];
    items = {
      add: (file: File) => {
        this.fileArray.push(file);
      },
    };
    get files(): FileList {
      const list: Record<number, File> & { length: number; item: (i: number) => File | null } = {
        length: this.fileArray.length,
        item: (i: number) => this.fileArray[i] || null,
      };
      this.fileArray.forEach((f, idx) => {
        list[idx] = f;
      });
      return list as unknown as FileList;
    }
  }
  win.DataTransfer = PolyfillDataTransfer;
  // Allow JSDOM HTMLInputElement.files assignment when a Polyfill FileList is provided
  Object.defineProperty(dom.window.HTMLInputElement.prototype, 'files', {
    configurable: true,
    get() {
      return this._polyFiles || { length: 0, item: () => null };
    },
    set(val) {
      this._polyFiles = val;
    },
  });
}

describe('Automatic Resume Attachment', () => {
  it('attaches PDF resume to the resume input and skips cover letter input', () => {
    const dom = new JSDOM(`
      <form>
        <label for="cover">Cover Letter</label>
        <input id="cover" name="cover_letter" type="file" accept=".pdf,.docx" />

        <label for="resume">Upload Resume / CV</label>
        <input id="resume" name="resume_file" type="file" accept=".pdf,.docx" />
      </form>
    `);
    attachDataTransferPolyfill(dom);
    const doc = dom.window.document;

    let changeFired = false;
    doc.getElementById('resume')!.addEventListener('change', () => {
      changeFired = true;
    });

    const result = attachResumeToForm(doc, genericAdapter, {
      filename: 'alex-cloud.pdf',
      mimeType: 'application/pdf',
      bytes: new TextEncoder().encode('%PDF-1.4 sample'),
    });

    expect(result.attached).toBe(true);
    expect(result.manualRequired).toBe(false);
    expect(changeFired).toBe(true);
    const resumeInput = doc.getElementById('resume') as HTMLInputElement;
    const coverInput = doc.getElementById('cover') as HTMLInputElement;
    expect(resumeInput.files?.length).toBe(1);
    expect(resumeInput.files?.[0]?.name).toBe('alex-cloud.pdf');
    expect(coverInput.files?.length).toBe(0);
  });

  it('supports DOCX attachment and flags accept mismatch for manual action', () => {
    const dom = new JSDOM(`
      <form>
        <label for="cv">Attach Resume (PDF only)</label>
        <input id="cv" name="resume" type="file" accept=".pdf" />
      </form>
    `);
    attachDataTransferPolyfill(dom);
    const doc = dom.window.document;

    const mismatch = attachResumeToForm(doc, genericAdapter, {
      filename: 'cv.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      bytes: new Uint8Array([0x50, 0x4b, 0x03, 0x04]),
    });

    expect(mismatch.attached).toBe(false);
    expect(mismatch.manualRequired).toBe(true);
    expect(mismatch.blockedReason).toContain('.pdf');

    // Now allow docx
    doc.getElementById('cv')!.setAttribute('accept', '.pdf,.docx');
    const ok = attachResumeToForm(doc, genericAdapter, {
      filename: 'cv.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      bytes: new Uint8Array([0x50, 0x4b, 0x03, 0x04]),
    });
    expect(ok.attached).toBe(true);
  });

  it('reports graceful manual fallback when DataTransfer or file assignment is blocked', () => {
    const dom = new JSDOM(`
      <form>
        <label for="res">Resume</label>
        <input id="res" name="resume" type="file" />
      </form>
    `);
    const result = attachResumeToForm(dom.window.document, genericAdapter, {
      filename: 'resume.pdf',
      mimeType: 'application/pdf',
      bytes: new Uint8Array([0x25, 0x50, 0x44, 0x46]),
    });
    expect(result.attached).toBe(false);
    expect(result.manualRequired).toBe(true);
    expect(result.blockedReason).toBeTruthy();
  });
});
