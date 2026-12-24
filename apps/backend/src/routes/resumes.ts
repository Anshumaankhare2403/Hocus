import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { Router, type Response } from 'express';
import multer from 'multer';
import { resumeUpdateSchema } from '@autoapply/validation';
import { env } from '../config/env.js';
import { requireAuth } from '../middleware/auth.js';
import { validateBody, validateObjectIdParam } from '../middleware/validate.js';
import { ResumeModel, type ResumeDocument } from '../models/Resume.js';
import { BadRequestError, NotFoundError } from '../utils/errors.js';
import {
  ensureUploadDir,
  resolveSafeUploadPath,
  sanitizeOriginalFilename,
  validateResumeBuffer,
} from '../utils/fileSecurity.js';
import { logger } from '../utils/logger.js';
import { parseResumeBuffer } from '../utils/resumeParser.js';

export const resumesRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.maxResumeSizeBytes,
    files: 1,
  },
});

async function streamResumeFile(
  resume: ResumeDocument,
  res: Response,
  inline: boolean
): Promise<void> {
  const safePath = resolveSafeUploadPath(env.uploadDir, resume.storedFilename);
  let fileBuffer: Buffer;
  try {
    fileBuffer = await fs.readFile(safePath);
  } catch {
    throw new NotFoundError('Resume file is no longer available on disk');
  }

  const downloadName = sanitizeOriginalFilename(resume.originalFilename);
  res.setHeader('Content-Type', resume.mimeType);
  res.setHeader('Content-Length', String(fileBuffer.length));
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader(
    'Content-Disposition',
    `${inline ? 'inline' : 'attachment'}; filename="${downloadName}"`
  );
  res.send(fileBuffer);
}

resumesRouter.get('/', requireAuth(['dashboard', 'extension']), async (req, res, next) => {
  try {
    const resumes = await ResumeModel.find({ userId: req.auth!.userId }).sort({
      isDefault: -1,
      updatedAt: -1,
    });
    res.json({ resumes: resumes.map((r) => r.toPublicJSON()) });
  } catch (err) {
    next(err);
  }
});

resumesRouter.post(
  '/upload',
  requireAuth(['dashboard']),
  upload.single('file'),
  async (req, res, next) => {
    try {
      if (!req.file) {
        throw new BadRequestError('Resume file is required (multipart field "file")');
      }

      const validated = await validateResumeBuffer(
        req.file.buffer,
        req.file.mimetype,
        req.file.originalname,
        env.maxResumeSizeBytes
      );

      await ensureUploadDir(env.uploadDir);
      const storedFilename = `${crypto.randomUUID()}${validated.extension}`;
      const destinationPath = resolveSafeUploadPath(env.uploadDir, storedFilename);
      await fs.writeFile(destinationPath, req.file.buffer);

      const rawTitle = typeof req.body.title === 'string' ? req.body.title.trim() : '';
      const defaultTitle = path.basename(
        validated.sanitizedOriginalName,
        path.extname(validated.sanitizedOriginalName)
      );
      const title = (rawTitle || defaultTitle).slice(0, 160);
      const category =
        typeof req.body.category === 'string' && req.body.category.trim()
          ? req.body.category.trim().slice(0, 100)
          : 'General';

      let keywords: string[] = [];
      if (typeof req.body.keywords === 'string' && req.body.keywords.trim()) {
        keywords = req.body.keywords
          .split(',')
          .map((k: string) => k.trim())
          .filter(Boolean)
          .slice(0, 30);
      } else if (Array.isArray(req.body.keywords)) {
        keywords = req.body.keywords
          .map((k: unknown) => String(k).trim())
          .filter(Boolean)
          .slice(0, 30);
      }

      const existingCount = await ResumeModel.countDocuments({ userId: req.auth!.userId });
      const wantsDefault =
        req.body.isDefault === true || req.body.isDefault === 'true' || existingCount === 0;

      if (wantsDefault && existingCount > 0) {
        await ResumeModel.updateMany(
          { userId: req.auth!.userId },
          { $set: { isDefault: false } }
        );
      }

      let parsedPreview = null;
      if (req.body.parse === 'true' || req.body.parse === true) {
        parsedPreview = await parseResumeBuffer(req.file.buffer, validated.mimeType);
      }

      const created = await ResumeModel.create({
        userId: req.auth!.userId,
        title,
        originalFilename: validated.sanitizedOriginalName,
        storedFilename,
        mimeType: validated.mimeType,
        fileSize: req.file.buffer.length,
        sha256: validated.sha256,
        category,
        keywords,
        isDefault: wantsDefault,
        storageMode: 'cloud',
        parsedPreview,
      });

      logger.info('Resume uploaded', {
        userId: req.auth!.userId,
        resumeId: created._id.toString(),
        mimeType: validated.mimeType,
        fileSize: req.file.buffer.length,
      });

      res.status(201).json({ resume: created.toPublicJSON() });
    } catch (err) {
      next(err);
    }
  }
);

resumesRouter.get(
  '/:id',
  requireAuth(['dashboard', 'extension']),
  validateObjectIdParam('id'),
  async (req, res, next) => {
    try {
      const resume = await ResumeModel.findOne({
        _id: req.params.id,
        userId: req.auth!.userId,
      });
      if (!resume) {
        throw new NotFoundError('Resume not found');
      }

      if (req.query.download === '1' || req.query.download === 'true') {
        await streamResumeFile(resume, res, req.query.preview === '1');
        return;
      }

      res.json({ resume: resume.toPublicJSON() });
    } catch (err) {
      next(err);
    }
  }
);

resumesRouter.get(
  '/:id/download',
  requireAuth(['dashboard', 'extension']),
  validateObjectIdParam('id'),
  async (req, res, next) => {
    try {
      const resume = await ResumeModel.findOne({
        _id: req.params.id,
        userId: req.auth!.userId,
      });
      if (!resume) {
        throw new NotFoundError('Resume not found');
      }

      await streamResumeFile(
        resume,
        res,
        req.query.preview === '1' || req.query.preview === 'true'
      );
    } catch (err) {
      next(err);
    }
  }
);

resumesRouter.put(
  '/:id',
  requireAuth(['dashboard']),
  validateObjectIdParam('id'),
  validateBody(resumeUpdateSchema),
  async (req, res, next) => {
    try {
      const updated = await ResumeModel.findOneAndUpdate(
        { _id: req.params.id, userId: req.auth!.userId },
        { $set: req.body },
        { new: true, runValidators: true }
      );
      if (!updated) {
        throw new NotFoundError('Resume not found');
      }
      res.json({ resume: updated.toPublicJSON() });
    } catch (err) {
      next(err);
    }
  }
);

resumesRouter.put(
  '/:id/default',
  requireAuth(['dashboard']),
  validateObjectIdParam('id'),
  async (req, res, next) => {
    try {
      const target = await ResumeModel.findOne({
        _id: req.params.id,
        userId: req.auth!.userId,
      });
      if (!target) {
        throw new NotFoundError('Resume not found');
      }

      await ResumeModel.updateMany(
        { userId: req.auth!.userId, _id: { $ne: target._id } },
        { $set: { isDefault: false } }
      );
      target.isDefault = true;
      await target.save();

      res.json({ resume: target.toPublicJSON() });
    } catch (err) {
      next(err);
    }
  }
);

resumesRouter.post(
  '/:id/parse',
  requireAuth(['dashboard']),
  validateObjectIdParam('id'),
  async (req, res, next) => {
    try {
      const resume = await ResumeModel.findOne({
        _id: req.params.id,
        userId: req.auth!.userId,
      });
      if (!resume) {
        throw new NotFoundError('Resume not found');
      }
      const safePath = resolveSafeUploadPath(env.uploadDir, resume.storedFilename);
      let fileBuffer: Buffer;
      try {
        fileBuffer = await fs.readFile(safePath);
      } catch {
        throw new NotFoundError('Resume file is missing from storage');
      }

      const parsedPreview = await parseResumeBuffer(fileBuffer, resume.mimeType);
      resume.parsedPreview = parsedPreview;
      await resume.save();

      res.json({ parsedPreview, resume: resume.toPublicJSON() });
    } catch (err) {
      next(err);
    }
  }
);

resumesRouter.delete(
  '/:id',
  requireAuth(['dashboard']),
  validateObjectIdParam('id'),
  async (req, res, next) => {
    try {
      const deleted = await ResumeModel.findOneAndDelete({
        _id: req.params.id,
        userId: req.auth!.userId,
      });
      if (!deleted) {
        throw new NotFoundError('Resume not found');
      }

      const safePath = resolveSafeUploadPath(env.uploadDir, deleted.storedFilename);
      await fs.unlink(safePath).catch(() => undefined);

      if (deleted.isDefault) {
        const nextResume = await ResumeModel.findOne({ userId: req.auth!.userId }).sort({
          updatedAt: -1,
        });
        if (nextResume) {
          nextResume.isDefault = true;
          await nextResume.save();
        }
      }

      res.json({ message: 'Resume deleted successfully' });
    } catch (err) {
      next(err);
    }
  }
);
