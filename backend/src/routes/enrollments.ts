import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { CourseStatus, EnrollmentStatus, Role } from '@prisma/client';
import { prisma } from '../config/prisma';
import { authenticate, requireRole } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';

const router = Router();

const enrollSchema = z.object({
  courseId: z.string().uuid(),
  paymentReference: z.string().optional(),
});

// Get my enrollments
router.get('/me', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const enrollments = await prisma.enrollment.findMany({
      where: { userId: req.user!.userId },
      include: {
        course: {
          select: { id: true, title: true, slug: true, description: true, status: true, priceCents: true },
        },
      },
      orderBy: { enrolledAt: 'desc' },
    });
    res.json({ enrollments });
  } catch (err) {
    next(err);
  }
});

// Enroll in a course (enforces prerequisites and payment sandbox)
router.post('/', authenticate, requireRole(Role.LEARNER, Role.ADMIN), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { courseId, paymentReference } = enrollSchema.parse(req.body);
    const userId = req.user!.userId;

    const course = await prisma.course.findUnique({
      where: { id: courseId },
      include: { prerequisites: true },
    });

    if (!course || course.status !== CourseStatus.PUBLISHED) {
      throw new AppError('Course not found or not published', 404, 'COURSE_UNAVAILABLE');
    }

    const existing = await prisma.enrollment.findUnique({
      where: { userId_courseId: { userId, courseId } },
    });
    if (existing) {
      return res.status(200).json({ enrollment: existing, message: 'Already enrolled' });
    }

    // Check prerequisites
    if (course.prerequisites.length > 0) {
      const prereqIds = course.prerequisites.map((p) => p.prerequisiteCourseId);
      const completedPrereqs = await prisma.enrollment.findMany({
        where: {
          userId,
          courseId: { in: prereqIds },
          status: EnrollmentStatus.COMPLETED,
        },
      });
      if (completedPrereqs.length < prereqIds.length) {
        throw new AppError('Course prerequisites not satisfied', 403, 'PREREQUISITES_NOT_MET');
      }
    }

    // Paid course check (sandbox)
    const status =
      course.priceCents > 0 && !paymentReference ? EnrollmentStatus.PENDING_PAYMENT : EnrollmentStatus.ACTIVE;

    const enrollment = await prisma.$transaction(async (tx) => {
      const created = await tx.enrollment.create({
        data: {
          userId,
          courseId,
          status,
          paymentReference: paymentReference ?? null,
        },
      });

      await tx.notification.create({
        data: {
          userId,
          title: 'Course Enrollment',
          message:
            status === EnrollmentStatus.ACTIVE
              ? `You are now enrolled in ${course.title}.`
              : `Enrollment pending payment for ${course.title}.`,
        },
      });

      return created;
    });

    res.status(201).json({ enrollment });
  } catch (err) {
    next(err);
  }
});

export default router;
