import { Router } from 'express';
import { skillSchema } from '@autoapply/validation';
import { requireAuth } from '../middleware/auth.js';
import { validateBody, validateObjectIdParam } from '../middleware/validate.js';
import { SkillModel } from '../models/Skill.js';
import { NotFoundError } from '../utils/errors.js';

export const skillsRouter = Router();

skillsRouter.use(requireAuth(['dashboard']));

skillsRouter.get('/', async (req, res, next) => {
  try {
    const records = await SkillModel.find({ userId: req.auth!.userId }).sort({
      category: 1,
      name: 1,
    });
    res.json({ skills: records.map((r) => r.toPublicJSON()) });
  } catch (err) {
    next(err);
  }
});

skillsRouter.post('/', validateBody(skillSchema), async (req, res, next) => {
  try {
    const record = await SkillModel.create({
      ...req.body,
      userId: req.auth!.userId,
    });
    res.status(201).json({ skill: record.toPublicJSON() });
  } catch (err) {
    next(err);
  }
});

skillsRouter.put(
  '/:id',
  validateObjectIdParam('id'),
  validateBody(skillSchema),
  async (req, res, next) => {
    try {
      const updated = await SkillModel.findOneAndUpdate(
        { _id: req.params.id, userId: req.auth!.userId },
        { $set: req.body },
        { new: true, runValidators: true }
      );
      if (!updated) {
        throw new NotFoundError('Skill record not found');
      }
      res.json({ skill: updated.toPublicJSON() });
    } catch (err) {
      next(err);
    }
  }
);

skillsRouter.delete('/:id', validateObjectIdParam('id'), async (req, res, next) => {
  try {
    const deleted = await SkillModel.findOneAndDelete({
      _id: req.params.id,
      userId: req.auth!.userId,
    });
    if (!deleted) {
      throw new NotFoundError('Skill record not found');
    }
    res.json({ message: 'Skill deleted' });
  } catch (err) {
    next(err);
  }
});
