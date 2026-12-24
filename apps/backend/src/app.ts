import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { apiRateLimiter } from './middleware/rateLimit.js';
import { rejectNoSqlOperators } from './middleware/validate.js';
import { applicationsRouter } from './routes/applications.js';
import { authRouter } from './routes/auth.js';
import { educationRouter } from './routes/education.js';
import { experienceRouter } from './routes/experience.js';
import { extensionRouter } from './routes/extension.js';
import { overviewRouter } from './routes/overview.js';
import { profileRouter } from './routes/profile.js';
import { resumesRouter } from './routes/resumes.js';
import { skillsRouter } from './routes/skills.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  const allowedOrigins = new Set([
    env.dashboardOrigin,
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:4173',
    'http://127.0.0.1:4173',
  ]);

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) {
          callback(null, true);
          return;
        }
        if (allowedOrigins.has(origin) || origin.startsWith('chrome-extension://')) {
          callback(null, true);
          return;
        }
        callback(new Error(`Origin ${origin} is not allowed by CORS policy`));
      },
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      credentials: false,
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));
  app.use(rejectNoSqlOperators);
  app.use('/api', apiRateLimiter);

  app.get('/api/health', (_req, res) => {
    const dbReady = mongoose.connection.readyState === 1;
    res.status(dbReady ? 200 : 503).json({
      status: dbReady ? 'ok' : 'degraded',
      service: 'autoapply-pro-backend',
      database: dbReady ? 'connected' : 'disconnected',
      uptimeSeconds: Math.round(process.uptime()),
    });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/overview', overviewRouter);
  app.use('/api/profile', profileRouter);
  app.use('/api/education', educationRouter);
  app.use('/api/experience', experienceRouter);
  app.use('/api/skills', skillsRouter);
  app.use('/api/resumes', resumesRouter);
  app.use('/api/applications', applicationsRouter);
  app.use('/api/extension', extensionRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: 'API route not found', code: 'NOT_FOUND' });
  });

  app.use(errorHandler);
  return app;
}
