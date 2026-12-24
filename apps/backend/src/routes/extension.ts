import fs from 'node:fs/promises';
import { Router } from 'express';
import { extensionActivitySchema, extensionConnectSchema } from '@autoapply/validation';
import { env } from '../config/env.js';
import { issueJwtToken, requireAuth } from '../middleware/auth.js';
import { validateBody, validateObjectIdParam } from '../middleware/validate.js';
import { EducationModel } from '../models/Education.js';
import { ExperienceModel } from '../models/Experience.js';
import { ExtensionActivityModel } from '../models/ExtensionActivity.js';
import { ProfileModel } from '../models/Profile.js';
import { ResumeModel } from '../models/Resume.js';
import { RevokedTokenModel } from '../models/RevokedToken.js';
import { SkillModel } from '../models/Skill.js';
import { UserModel } from '../models/User.js';
import { BadRequestError, NotFoundError, UnauthorizedError } from '../utils/errors.js';
import { resolveSafeUploadPath, sanitizeOriginalFilename } from '../utils/fileSecurity.js';
import { logger } from '../utils/logger.js';

export const extensionRouter = Router();

extensionRouter.post(
  '/connect',
  requireAuth(['dashboard']),
  validateBody(extensionConnectSchema),
  async (req, res, next) => {
    try {
      const user = await UserModel.findById(req.auth!.userId);
      if (!user) {
        throw new UnauthorizedError('User not found');
      }

      user.extensionConnectedAt = new Date();
      user.extensionDeviceName = req.body.deviceName;
      await user.save();

      const { token } = issueJwtToken({
        userId: user._id.toString(),
        email: user.email,
        scope: 'extension',
        tokenVersion: user.tokenVersion,
      });

      logger.info('Extension connected', {
        userId: user._id.toString(),
        deviceName: req.body.deviceName,
      });

      res.json({
        extensionToken: token,
        user: user.toPublicJSON(),
        expiresIn: env.extensionJwtExpiresIn,
      });
    } catch (err) {
      next(err);
    }
  }
);

extensionRouter.post(
  '/disconnect',
  requireAuth(['dashboard', 'extension']),
  async (req, res, next) => {
    try {
      const user = await UserModel.findById(req.auth!.userId);
      if (!user) {
        throw new UnauthorizedError('User not found');
      }
      user.extensionConnectedAt = null;
      user.extensionDeviceName = null;
      if (req.auth?.scope === 'extension') {
        await RevokedTokenModel.updateOne(
          { jti: req.auth.jti },
          { $setOnInsert: { jti: req.auth.jti, expiresAt: new Date(req.auth.exp * 1000) } },
          { upsert: true }
        );
      }
      await user.save();
      res.json({ message: 'Extension disconnected', user: user.toPublicJSON() });
    } catch (err) {
      next(err);
    }
  }
);

extensionRouter.get(
  '/profile',
  requireAuth(['dashboard', 'extension']),
  async (req, res, next) => {
    try {
      const userId = req.auth!.userId;
      const [profile, education, experience, skills] = await Promise.all([
        ProfileModel.findOne({ userId }),
        EducationModel.find({ userId }).sort({ startYear: -1 }),
        ExperienceModel.find({ userId }).sort({ currentlyWorking: -1, startDate: -1 }),
        SkillModel.find({ userId }).sort({ category: 1, name: 1 }),
      ]);

      res.json({
        profile: profile ? profile.toPublicJSON() : null,
        education: education.map((e) => e.toPublicJSON()),
        experience: experience.map((e) => e.toPublicJSON()),
        skills: skills.map((s) => s.toPublicJSON()),
      });
    } catch (err) {
      next(err);
    }
  }
);

extensionRouter.get(
  '/resumes',
  requireAuth(['dashboard', 'extension']),
  async (req, res, next) => {
    try {
      const resumes = await ResumeModel.find({ userId: req.auth!.userId }).sort({
        isDefault: -1,
        updatedAt: -1,
      });
      res.json({ resumes: resumes.map((r) => r.toPublicJSON()) });
    } catch (err) {
      next(err);
    }
  }
);

extensionRouter.get(
  '/resumes/:id/download',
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
      const safePath = resolveSafeUploadPath(env.uploadDir, resume.storedFilename);
      const buffer = await fs.readFile(safePath).catch(() => null);
      if (!buffer) {
        throw new NotFoundError('Resume file missing from storage');
      }
      const filename = sanitizeOriginalFilename(resume.originalFilename);
      res.setHeader('Content-Type', resume.mimeType);
      res.setHeader('Content-Length', String(buffer.length));
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(buffer);
    } catch (err) {
      next(err);
    }
  }
);

extensionRouter.post(
  '/activity',
  requireAuth(['dashboard', 'extension']),
  validateBody(extensionActivitySchema),
  async (req, res, next) => {
    try {
      const userId = req.auth!.userId;
      let validResumeId: string | null = null;

      if (req.body.resumeId) {
        const resume = await ResumeModel.findOne({
          _id: req.body.resumeId,
          userId,
        });
        if (!resume) {
          throw new BadRequestError('Invalid resume reference');
        }
        validResumeId = resume._id.toString();
        if (req.body.resumeAttached) {
          resume.lastUsedAt = new Date();
          resume.usageCount += 1;
          await resume.save();
        }
      }

      const activity = await ExtensionActivityModel.create({
        ...req.body,
        resumeId: validResumeId,
        userId,
      });

      res.status(201).json({ activity: activity.toPublicJSON() });
    } catch (err) {
      next(err);
    }
  }
);
