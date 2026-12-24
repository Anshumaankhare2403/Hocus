import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  userSettingsSchema,
} from '@autoapply/validation';
import { env } from '../config/env.js';
import { issueJwtToken, requireAuth } from '../middleware/auth.js';
import { authRateLimiter } from '../middleware/rateLimit.js';
import { validateBody } from '../middleware/validate.js';
import { RevokedTokenModel } from '../models/RevokedToken.js';
import { UserModel } from '../models/User.js';
import { AppError, BadRequestError, UnauthorizedError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';

export const authRouter = Router();

const BCRYPT_ROUNDS = env.nodeEnv === 'test' ? 10 : 12;

authRouter.post('/register', authRateLimiter, validateBody(registerSchema), async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    const existing = await UserModel.findOne({ email });
    if (existing) {
      throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS');
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const user = await UserModel.create({
      name,
      email,
      passwordHash,
    });

    const { token } = issueJwtToken({
      userId: user._id.toString(),
      email: user.email,
      scope: 'dashboard',
      tokenVersion: user.tokenVersion,
    });

    logger.info('User registered', { userId: user._id.toString() });
    res.status(201).json({
      token,
      user: user.toPublicJSON(),
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', authRateLimiter, validateBody(loginSchema), async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await UserModel.findOne({ email });
    if (!user) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const { token } = issueJwtToken({
      userId: user._id.toString(),
      email: user.email,
      scope: 'dashboard',
      tokenVersion: user.tokenVersion,
    });

    logger.info('User logged in', { userId: user._id.toString() });
    res.json({
      token,
      user: user.toPublicJSON(),
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', requireAuth(['dashboard', 'extension']), async (req, res, next) => {
  try {
    if (req.auth) {
      await RevokedTokenModel.updateOne(
        { jti: req.auth.jti },
        { $setOnInsert: { jti: req.auth.jti, expiresAt: new Date(req.auth.exp * 1000) } },
        { upsert: true }
      );
    }
    res.json({ message: 'Logged out successfully' });
  } catch (err) {
    next(err);
  }
});

authRouter.post(
  '/forgot-password',
  authRateLimiter,
  validateBody(forgotPasswordSchema),
  async (req, res, next) => {
    try {
      const { email } = req.body;
      const user = await UserModel.findOne({ email });

      let devResetPreview: { resetToken: string; expiresAt: string } | undefined;

      if (user) {
        const rawToken = crypto.randomBytes(32).toString('hex');
        const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
        const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

        user.passwordResetTokenHash = tokenHash;
        user.passwordResetExpiresAt = expiresAt;
        await user.save();

        logger.info('Password reset requested', { userId: user._id.toString() });

        if (env.allowDevEmailPreview) {
          devResetPreview = {
            resetToken: rawToken,
            expiresAt: expiresAt.toISOString(),
          };
        }
      }

      res.json({
        message: 'If an account exists for that email, a password reset link has been issued.',
        ...(devResetPreview ? { devResetPreview } : {}),
      });
    } catch (err) {
      next(err);
    }
  }
);

authRouter.post(
  '/reset-password',
  authRateLimiter,
  validateBody(resetPasswordSchema),
  async (req, res, next) => {
    try {
      const { token, password } = req.body;
      const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

      const user = await UserModel.findOne({
        passwordResetTokenHash: tokenHash,
        passwordResetExpiresAt: { $gt: new Date() },
      });

      if (!user) {
        throw new BadRequestError('Password reset token is invalid or expired');
      }

      user.passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
      user.passwordResetTokenHash = null;
      user.passwordResetExpiresAt = null;
      user.tokenVersion += 1;
      await user.save();

      logger.info('Password reset completed', { userId: user._id.toString() });
      res.json({ message: 'Password has been reset successfully. Please sign in.' });
    } catch (err) {
      next(err);
    }
  }
);

authRouter.get('/me', requireAuth(['dashboard']), async (req, res, next) => {
  try {
    const user = await UserModel.findById(req.auth!.userId);
    if (!user) {
      throw new UnauthorizedError('Account not found');
    }
    res.json({ user: user.toPublicJSON() });
  } catch (err) {
    next(err);
  }
});

authRouter.put(
  '/settings',
  requireAuth(['dashboard']),
  validateBody(userSettingsSchema),
  async (req, res, next) => {
    try {
      const user = await UserModel.findById(req.auth!.userId);
      if (!user) {
        throw new UnauthorizedError('Account not found');
      }
      if (req.body.name !== undefined) user.name = req.body.name;
      if (req.body.themePreference !== undefined) user.themePreference = req.body.themePreference;
      if (req.body.localOnlyMode !== undefined) user.localOnlyMode = req.body.localOnlyMode;
      await user.save();

      res.json({ user: user.toPublicJSON() });
    } catch (err) {
      next(err);
    }
  }
);

authRouter.put(
  '/password',
  requireAuth(['dashboard']),
  validateBody(changePasswordSchema),
  async (req, res, next) => {
    try {
      const { currentPassword, newPassword } = req.body;
      const user = await UserModel.findById(req.auth!.userId);
      if (!user) {
        throw new UnauthorizedError('Account not found');
      }

      const valid = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!valid) {
        throw new BadRequestError('Current password is incorrect');
      }

      user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
      user.tokenVersion += 1;
      await user.save();

      const { token } = issueJwtToken({
        userId: user._id.toString(),
        email: user.email,
        scope: 'dashboard',
        tokenVersion: user.tokenVersion,
      });

      res.json({ message: 'Password updated successfully', token });
    } catch (err) {
      next(err);
    }
  }
);
