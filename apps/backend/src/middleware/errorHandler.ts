import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof multer.MulterError) {
    const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? `File size exceeds limit (${Math.round(env.maxResumeSizeBytes / (1024 * 1024))} MB)`
        : err.message;
    res.status(status).json({ error: message, code: 'UPLOAD_ERROR' });
    return;
  }

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
      ...(err.details ? { details: err.details } : {}),
    });
    return;
  }

  const errorMessage = err instanceof Error ? err.message : 'Unexpected server error';
  logger.error('Unhandled API error', {
    method: req.method,
    path: req.originalUrl,
    error: errorMessage,
  });

  res.status(500).json({
    error: env.isProd ? 'Internal server error' : errorMessage,
    code: 'INTERNAL_ERROR',
  });
}
