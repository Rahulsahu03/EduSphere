import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { EnrollmentStatus } from '@prisma/client';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import { authenticate } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';

const router = Router();

// Mock Video Streaming Provider (Signed URL with expiry)
router.get('/video/stream/:lessonId', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const lesson = await prisma.lesson.findUnique({
      where: { id: String(req.params.lessonId) },
      include: { topic: true },
    });
    if (!lesson) {
      throw new AppError('Lesson not found', 404, 'LESSON_NOT_FOUND');
    }

    const enrollment = await prisma.enrollment.findUnique({
      where: { userId_courseId: { userId: req.user!.userId, courseId: lesson.topic.courseId } },
    });
    if (!enrollment || enrollment.status !== EnrollmentStatus.ACTIVE) {
      throw new AppError('Active enrollment required for video access', 403, 'ENROLLMENT_REQUIRED');
    }

    const expiresAt = Math.floor(Date.now() / 1000) + 3600;
    const signature = crypto
      .createHmac('sha256', env.jwtAccessSecret)
      .update(`${lesson.id}:${req.user!.userId}:${expiresAt}`)
      .digest('hex');

    res.json({
      provider: 'mock-streaming-provider',
      lessonId: lesson.id,
      streamUrl: lesson.videoUrl || `https://sandbox-stream.edusphere.local/hls/${lesson.id}/master.m3u8`,
      expiresAt,
      signature,
    });
  } catch (err) {
    next(err);
  }
});

// Payment Sandbox Webhook (verifies HMAC signature + idempotent enrollment activation)
const paymentWebhookSchema = z.object({
  eventId: z.string().min(4),
  userId: z.string().uuid(),
  courseId: z.string().uuid(),
  paymentReference: z.string().min(4),
  status: z.enum(['SUCCEEDED', 'FAILED']),
});

router.post('/payments/webhook', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const sig = req.headers['x-sandbox-signature'] as string | undefined;
    const rawBody = JSON.stringify(req.body);
    const expectedSig = crypto.createHmac('sha256', env.paymentWebhookSecret).update(rawBody).digest('hex');

    if (!sig || sig !== expectedSig) {
      throw new AppError('Invalid webhook signature', 401, 'INVALID_WEBHOOK_SIGNATURE');
    }

    const payload = paymentWebhookSchema.parse(req.body);
    if (payload.status !== 'SUCCEEDED') {
      return res.json({ received: true, action: 'ignored_failed_payment' });
    }

    await prisma.enrollment.upsert({
      where: { userId_courseId: { userId: payload.userId, courseId: payload.courseId } },
      update: { status: EnrollmentStatus.ACTIVE, paymentReference: payload.paymentReference },
      create: {
        userId: payload.userId,
        courseId: payload.courseId,
        status: EnrollmentStatus.ACTIVE,
        paymentReference: payload.paymentReference,
      },
    });

    res.json({ received: true, status: 'ENROLLMENT_ACTIVATED' });
  } catch (err) {
    next(err);
  }
});

// Email / Calendar Sandbox Notification
router.post('/notifications/email-sandbox', authenticate, async (req: Request, res: Response) => {
  res.json({
    provider: 'email-calendar-sandbox',
    status: 'QUEUED_SANDBOX',
    to: req.user!.email,
    subject: req.body?.subject || 'EduSphere Study Reminder',
    icsEventId: `ics-${Date.now()}`,
  });
});

export default router;
