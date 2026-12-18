import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { EnrollmentStatus } from '@prisma/client';
import { prisma } from '../config/prisma';
import { authenticate } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';

const router = Router();

// Get my certificates
router.get('/me', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const certificates = await prisma.certificate.findMany({
      where: { userId: req.user!.userId },
      include: { course: { select: { id: true, title: true, slug: true } } },
      orderBy: { issuedAt: 'desc' },
    });
    res.json({ certificates });
  } catch (err) {
    next(err);
  }
});

// Issue certificate (strict server-side eligibility verification)
router.post('/courses/:courseId/issue', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.userId;
    const courseId = String(req.params.courseId);

    const existing = await prisma.certificate.findUnique({
      where: { userId_courseId: { userId, courseId } },
    });
    if (existing) {
      return res.json({ certificate: existing });
    }

    const enrollment = await prisma.enrollment.findUnique({
      where: { userId_courseId: { userId, courseId } },
    });
    if (!enrollment || enrollment.status === EnrollmentStatus.PENDING_PAYMENT) {
      throw new AppError('Active enrollment required', 403, 'ENROLLMENT_REQUIRED');
    }

    // 1. Check all lessons in course are completed
    const topics = await prisma.topic.findMany({
      where: { courseId },
      include: { lessons: { select: { id: true } } },
    });
    const lessonIds = topics.flatMap((t) => t.lessons.map((l) => l.id));
    if (lessonIds.length > 0) {
      const completedCount = await prisma.lessonProgress.count({
        where: { userId, lessonId: { in: lessonIds }, completed: true },
      });
      if (completedCount < lessonIds.length) {
        throw new AppError('All course lessons must be completed before certificate issuance', 403, 'LESSONS_INCOMPLETE');
      }
    }

    // 2. Check all course assessments have at least one passing attempt
    const assessments = await prisma.assessment.findMany({ where: { courseId }, select: { id: true } });
    for (const assessment of assessments) {
      const passedAttempt = await prisma.assessmentAttempt.findFirst({
        where: { assessmentId: assessment.id, userId, passed: true },
      });
      if (!passedAttempt) {
        throw new AppError('All course assessments must be passed before certificate issuance', 403, 'ASSESSMENTS_INCOMPLETE');
      }
    }

    const certificateCode = `EDU-${crypto.randomBytes(4).toString('hex').toUpperCase()}-${Date.now().toString(36).toUpperCase()}`;

    const certificate = await prisma.$transaction(async (tx) => {
      await tx.enrollment.update({
        where: { id: enrollment.id },
        data: { status: EnrollmentStatus.COMPLETED, completedAt: new Date() },
      });

      const created = await tx.certificate.create({
        data: {
          userId,
          courseId,
          certificateCode,
        },
      });

      await tx.auditLog.create({
        data: {
          userId,
          action: 'CERTIFICATE_ISSUED',
          resource: 'Certificate',
          resourceId: created.id,
          details: { courseId, certificateCode },
          correlationId: req.requestId,
        },
      });

      return created;
    });

    res.status(201).json({ certificate });
  } catch (err) {
    next(err);
  }
});

export default router;
