import type { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import type { ZodSchema } from 'zod';
import { BadRequestError } from '../utils/errors.js';

function containsDangerousOperator(value: unknown): boolean {
  if (value === null || value === undefined || typeof value !== 'object') {
    return false;
  }
  if (Array.isArray(value)) {
    return value.some(containsDangerousOperator);
  }
  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    if (key.startsWith('$') || key.includes('.') || key === '__proto__' || key === 'constructor') {
      return true;
    }
    if (containsDangerousOperator(nested)) {
      return true;
    }
  }
  return false;
}

export function rejectNoSqlOperators(req: Request, _res: Response, next: NextFunction): void {
  if (
    containsDangerousOperator(req.body) ||
    containsDangerousOperator(req.query) ||
    containsDangerousOperator(req.params)
  ) {
    return next(new BadRequestError('Disallowed key characters detected in request'));
  }
  next();
}

export function validateBody<T>(schema: ZodSchema<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      const issues = parsed.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }));
      return next(new BadRequestError(issues[0]?.message || 'Validation failed', issues));
    }
    req.body = parsed.data;
    next();
  };
}

export function validateObjectIdParam(paramName = 'id') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const id = req.params[paramName];
    if (typeof id !== 'string' || !mongoose.Types.ObjectId.isValid(id)) {
      return next(new BadRequestError(`Invalid identifier for ${paramName}`));
    }
    next();
  };
}
