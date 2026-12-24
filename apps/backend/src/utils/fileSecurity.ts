import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import JSZip from 'jszip';
import type { ResumeMimeType } from '@autoapply/shared-types';
import { BadRequestError } from './errors.js';

const PDF_MAGIC = Buffer.from([0x25, 0x50, 0x44, 0x46, 0x2d]); // %PDF-
const ZIP_MAGIC = Buffer.from([0x50, 0x4b, 0x03, 0x04]); // PK\x03\x04

export interface ValidatedResumeFile {
  mimeType: ResumeMimeType;
  extension: '.pdf' | '.docx';
  sanitizedOriginalName: string;
  sha256: string;
}

export function sanitizeOriginalFilename(rawName: string): string {
  const base = path.basename(rawName || 'resume').replace(/[^\w.\- ()]/g, '_').trim();
  return base.slice(0, 140) || 'resume';
}

export async function validateResumeBuffer(
  buffer: Buffer,
  declaredMime: string,
  originalFilename: string,
  maxBytes: number
): Promise<ValidatedResumeFile> {
  if (!buffer || buffer.length === 0) {
    throw new BadRequestError('Uploaded file is empty');
  }
  if (buffer.length > maxBytes) {
    throw new BadRequestError(`File size exceeds maximum allowed limit (${Math.round(maxBytes / (1024 * 1024))} MB)`);
  }

  const sanitizedOriginalName = sanitizeOriginalFilename(originalFilename);
  const lowerExt = path.extname(sanitizedOriginalName).toLowerCase();
  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');

  const isPdfSignature = buffer.subarray(0, 5).equals(PDF_MAGIC);
  if (isPdfSignature) {
    if (lowerExt && lowerExt !== '.pdf') {
      throw new BadRequestError('File extension does not match PDF content');
    }
    if (declaredMime && declaredMime !== 'application/pdf' && declaredMime !== 'application/octet-stream') {
      throw new BadRequestError('Unsupported MIME type for PDF file');
    }
    return {
      mimeType: 'application/pdf',
      extension: '.pdf',
      sanitizedOriginalName: sanitizedOriginalName.endsWith('.pdf')
        ? sanitizedOriginalName
        : `${sanitizedOriginalName}.pdf`,
      sha256,
    };
  }

  const isZipSignature = buffer.subarray(0, 4).equals(ZIP_MAGIC);
  if (isZipSignature) {
    if (lowerExt && lowerExt !== '.docx') {
      throw new BadRequestError('Only PDF and DOCX resume files are supported');
    }
    let zip: JSZip;
    try {
      zip = await JSZip.loadAsync(buffer);
    } catch {
      throw new BadRequestError('Corrupted DOCX archive');
    }
    const hasContentTypes = Boolean(zip.file('[Content_Types].xml'));
    const hasWordDoc = Boolean(zip.file('word/document.xml'));
    if (!hasContentTypes || !hasWordDoc) {
      throw new BadRequestError('Uploaded archive is not a valid DOCX document');
    }
    const docxMime: ResumeMimeType =
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    if (
      declaredMime &&
      declaredMime !== docxMime &&
      declaredMime !== 'application/octet-stream' &&
      declaredMime !== 'application/zip'
    ) {
      throw new BadRequestError('Unsupported MIME type for DOCX file');
    }
    return {
      mimeType: docxMime,
      extension: '.docx',
      sanitizedOriginalName: sanitizedOriginalName.endsWith('.docx')
        ? sanitizedOriginalName
        : `${sanitizedOriginalName}.docx`,
      sha256,
    };
  }

  throw new BadRequestError('Unsupported file format. Only valid PDF and DOCX resumes are accepted.');
}

export function resolveSafeUploadPath(uploadDir: string, storedFilename: string): string {
  const safeName = path.basename(storedFilename);
  if (!safeName || safeName !== storedFilename) {
    throw new BadRequestError('Invalid stored filename');
  }
  const resolvedRoot = path.resolve(uploadDir);
  const resolvedTarget = path.resolve(resolvedRoot, safeName);
  if (!resolvedTarget.startsWith(resolvedRoot + path.sep)) {
    throw new BadRequestError('Invalid storage path');
  }
  return resolvedTarget;
}

export async function ensureUploadDir(uploadDir: string): Promise<void> {
  await fs.mkdir(uploadDir, { recursive: true });
}
