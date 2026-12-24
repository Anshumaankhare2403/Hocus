import { Router } from 'express';
import { profileSchema } from '@autoapply/validation';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { ProfileModel } from '../models/Profile.js';

export const profileRouter = Router();

profileRouter.use(requireAuth(['dashboard']));

profileRouter.get('/', async (req, res, next) => {
  try {
    const profile = await ProfileModel.findOne({ userId: req.auth!.userId });
    res.json({ profile: profile ? profile.toPublicJSON() : null });
  } catch (err) {
    next(err);
  }
});

profileRouter.put('/', validateBody(profileSchema), async (req, res, next) => {
  try {
    const profile = await ProfileModel.findOneAndUpdate(
      { userId: req.auth!.userId },
      { $set: { ...req.body, userId: req.auth!.userId } },
      { new: true, upsert: true, runValidators: true }
    );
    res.json({ profile: profile.toPublicJSON() });
  } catch (err) {
    next(err);
  }
});

profileRouter.delete('/', async (req, res, next) => {
  try {
    await ProfileModel.deleteOne({ userId: req.auth!.userId });
    res.json({ message: 'Personal profile cleared' });
  } catch (err) {
    next(err);
  }
});
