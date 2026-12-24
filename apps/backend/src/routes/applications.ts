import { Router } from 'express';
import { applicationSchema } from '@autoapply/validation';
import { requireAuth } from '../middleware/auth.js';
import { validateBody, validateObjectIdParam } from '../middleware/validate.js';
import { ApplicationModel } from '../models/Application.js';
import { ResumeModel } from '../models/Resume.js';
import { BadRequestError, NotFoundError } from '../utils/errors.js';

export const applicationsRouter = Router();

applicationsRouter.get('/', requireAuth(['dashboard', 'extension']), async (req, res, next) => {
  try {
    const query: Record<string, unknown> = { userId: req.auth!.userId };
    if (typeof req.query.status === 'string' && req.query.status !== 'all') {
      query.status = req.query.status;
    }

    let records = await ApplicationModel.find(query).sort({
      applicationDate: -1,
      createdAt: -1,
    });

    if (typeof req.query.q === 'string' && req.query.q.trim()) {
      const needle = req.query.q.trim().toLowerCase();
      records = records.filter(
        (r) =>
          r.companyName.toLowerCase().includes(needle) ||
          r.jobTitle.toLowerCase().includes(needle) ||
          r.notes.toLowerCase().includes(needle)
      );
    }

    res.json({ applications: records.map((r) => r.toPublicJSON()) });
  } catch (err) {
    next(err);
  }
});

applicationsRouter.post(
  '/',
  requireAuth(['dashboard', 'extension']),
  validateBody(applicationSchema),
  async (req, res, next) => {
    try {
      let resumeTitle = req.body.resumeTitle || '';
      if (req.body.resumeId) {
        const resume = await ResumeModel.findOne({
          _id: req.body.resumeId,
          userId: req.auth!.userId,
        });
        if (!resume) {
          throw new BadRequestError('Selected resume does not belong to this account');
        }
        if (!resumeTitle) {
          resumeTitle = resume.title;
        }
      }

      const created = await ApplicationModel.create({
        ...req.body,
        resumeTitle,
        userId: req.auth!.userId,
      });

      res.status(201).json({ application: created.toPublicJSON() });
    } catch (err) {
      next(err);
    }
  }
);

applicationsRouter.put(
  '/:id',
  requireAuth(['dashboard']),
  validateObjectIdParam('id'),
  validateBody(applicationSchema),
  async (req, res, next) => {
    try {
      let resumeTitle = req.body.resumeTitle || '';
      if (req.body.resumeId) {
        const resume = await ResumeModel.findOne({
          _id: req.body.resumeId,
          userId: req.auth!.userId,
        });
        if (!resume) {
          throw new BadRequestError('Selected resume does not belong to this account');
        }
        if (!resumeTitle) {
          resumeTitle = resume.title;
        }
      }

      const updated = await ApplicationModel.findOneAndUpdate(
        { _id: req.params.id, userId: req.auth!.userId },
        { $set: { ...req.body, resumeTitle } },
        { new: true, runValidators: true }
      );
      if (!updated) {
        throw new NotFoundError('Application record not found');
      }
      res.json({ application: updated.toPublicJSON() });
    } catch (err) {
      next(err);
    }
  }
);

applicationsRouter.delete(
  '/:id',
  requireAuth(['dashboard']),
  validateObjectIdParam('id'),
  async (req, res, next) => {
    try {
      const deleted = await ApplicationModel.findOneAndDelete({
        _id: req.params.id,
        userId: req.auth!.userId,
      });
      if (!deleted) {
        throw new NotFoundError('Application record not found');
      }
      res.json({ message: 'Application deleted' });
    } catch (err) {
      next(err);
    }
  }
);
