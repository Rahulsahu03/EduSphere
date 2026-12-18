import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { env } from './config/env';
import { prisma } from './config/prisma';
import { requestIdMiddleware } from './middleware/requestId';
import { errorHandler } from './middleware/errorHandler';

import authRoutes from './routes/auth';
import courseRoutes from './routes/courses';
import enrollmentRoutes from './routes/enrollments';
import progressRoutes from './routes/progress';
import assessmentRoutes from './routes/assessments';
import submissionRoutes from './routes/submissions';
import certificateRoutes from './routes/certificates';
import adminRoutes from './routes/admin';
import integrationRoutes from './routes/integrations';
import aiRoutes from './routes/ai';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(cors({ origin: env.frontendUrl, credentials: true }));
  app.use(express.json({ limit: '2mb' }));
  app.use(requestIdMiddleware);

  app.use(
    rateLimit({
      windowMs: 60 * 1000,
      max: 120,
      standardHeaders: true,
      legacyHeaders: false,
    })
  );

  // Health & Readiness endpoints
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'edusphere-backend', timestamp: new Date().toISOString() });
  });

  app.get('/ready', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ status: 'ready', database: 'connected' });
    } catch {
      res.status(503).json({ status: 'not_ready', database: 'disconnected' });
    }
  });

  // API v1 routes
  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/courses', courseRoutes);
  app.use('/api/v1/enrollments', enrollmentRoutes);
  app.use('/api/v1/progress', progressRoutes);
  app.use('/api/v1/assessments', assessmentRoutes);
  app.use('/api/v1/submissions', submissionRoutes);
  app.use('/api/v1/certificates', certificateRoutes);
  app.use('/api/v1/admin', adminRoutes);
  app.use('/api/v1/integrations', integrationRoutes);
  app.use('/api/v1/ai', aiRoutes);

  app.use(errorHandler);
  return app;
}
