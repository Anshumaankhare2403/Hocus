import { Router } from 'express';
import { experienceSchema } from '@autoapply/validation';
import { requireAuth } from '../middleware/auth.js';
import { validateBody, validateObjectIdParam } from '../middleware/validate.js';
import { ExperienceModel } from '../models/Experience.js';
import { NotFoundError } from '../utils/errors.js';

export const experienceRouter = Router();

experienceRouter.use(requireAuth(['dashboard']));

experienceRouter.get('/', async (req, res, next) => {
  try {
    const records = await ExperienceModel.find({ userId: req.auth!.userId }).sort({
      currentlyWorking: -1,
      startDate: -1,
      createdAt: -1,
    });
    res.json({ experience: records.map((r) => r.toPublicJSON()) });
  } catch (err) {
    next(err);
  }
});

experienceRouter.post('/', validateBody(experienceSchema), async (req, res, next) => {
  try {
    const record = await ExperienceModel.create({
      ...req.body,
      endDate: req.body.currentlyWorking ? null : req.body.endDate || null,
      userId: req.auth!.userId,
    });
    res.status(201).json({ experience: record.toPublicJSON() });
  } catch (err) {
    next(err);
  }
});

experienceRouter.put(
  '/:id',
  validateObjectIdParam('id'),
  validateBody(experienceSchema),
  async (req, res, next) => {
    try {
      const updated = await ExperienceModel.findOneAndUpdate(
        { _id: req.params.id, userId: req.auth!.userId },
        {
          $set: {
            ...req.body,
            endDate: req.body.currentlyWorking ? null : req.body.endDate || null,
          },
        },
        { new: true, runValidators: true }
      );
      if (!updated) {
        throw new NotFoundError('Experience record not found');
      }
      res.json({ experience: updated.toPublicJSON() });
    } catch (err) {
      next(err);
    }
  }
);

experienceRouter.delete('/:id', validateObjectIdParam('id'), async (req, res, next) => {
  try {
    const deleted = await ExperienceModel.findOneAndDelete({
      _id: req.params.id,
      userId: req.auth!.userId,
    });
    if (!deleted) {
      throw new NotFoundError('Experience record not found');
    }
    res.json({ message: 'Experience record deleted' });
  } catch (err) {
    next(err);
  }
});
