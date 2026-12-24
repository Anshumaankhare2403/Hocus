import { Router } from 'express';
import { educationSchema } from '@autoapply/validation';
import { requireAuth } from '../middleware/auth.js';
import { validateBody, validateObjectIdParam } from '../middleware/validate.js';
import { EducationModel } from '../models/Education.js';
import { NotFoundError } from '../utils/errors.js';

export const educationRouter = Router();

educationRouter.use(requireAuth(['dashboard']));

educationRouter.get('/', async (req, res, next) => {
  try {
    const records = await EducationModel.find({ userId: req.auth!.userId }).sort({
      startYear: -1,
      createdAt: -1,
    });
    res.json({ education: records.map((r) => r.toPublicJSON()) });
  } catch (err) {
    next(err);
  }
});

educationRouter.post('/', validateBody(educationSchema), async (req, res, next) => {
  try {
    const record = await EducationModel.create({
      ...req.body,
      userId: req.auth!.userId,
    });
    res.status(201).json({ education: record.toPublicJSON() });
  } catch (err) {
    next(err);
  }
});

educationRouter.put(
  '/:id',
  validateObjectIdParam('id'),
  validateBody(educationSchema),
  async (req, res, next) => {
    try {
      const updated = await EducationModel.findOneAndUpdate(
        { _id: req.params.id, userId: req.auth!.userId },
        { $set: req.body },
        { new: true, runValidators: true }
      );
      if (!updated) {
        throw new NotFoundError('Education record not found');
      }
      res.json({ education: updated.toPublicJSON() });
    } catch (err) {
      next(err);
    }
  }
);

educationRouter.delete('/:id', validateObjectIdParam('id'), async (req, res, next) => {
  try {
    const deleted = await EducationModel.findOneAndDelete({
      _id: req.params.id,
      userId: req.auth!.userId,
    });
    if (!deleted) {
      throw new NotFoundError('Education record not found');
    }
    res.json({ message: 'Education record deleted' });
  } catch (err) {
    next(err);
  }
});
