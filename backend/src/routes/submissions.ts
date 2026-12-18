import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { EnrollmentStatus, GradingState, Role } from '@prisma/client';
import { prisma } from '../config/prisma';
import { authenticate, requireRole } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';

const router = Router();

const submitAssignmentSchema = z.object({
  assignmentId: z.string().uuid(),
  contentUrl: z.string().url().optional(),
  textContent: z.string().min(5).max(20000).optional(),
  idempotencyKey: z.string().min(4).max(128).optional(),
});

const gradeSubmissionSchema = z.object({
  rubricScores: z
    .array(
      z.object({
        criterion: z.string().min(1),
        maxPoints: z.number().positive(),
        awardedPoints: z.number().min(0),
        comment: z.string().optional(),
      })
    )
    .min(1),
  feedback: z.string().min(2).max(5000),
  isReEvaluation: z.boolean().optional().default(false),
});

// Learner submits assignment
router.post('/', authenticate, requireRole(Role.LEARNER, Role.ADMIN), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = submitAssignmentSchema.parse(req.body);
    const userId = req.user!.userId;

    if (data.idempotencyKey) {
      const existing = await prisma.submission.findUnique({
        where: { idempotencyKey: data.idempotencyKey },
      });
      if (existing) {
        return res.status(200).json({ submission: existing, idempotent: true });
      }
    }

    const assignment = await prisma.assignment.findUnique({ where: { id: data.assignmentId } });
    if (!assignment) {
      throw new AppError('Assignment not found', 404, 'ASSIGNMENT_NOT_FOUND');
    }

    const enrollment = await prisma.enrollment.findUnique({
      where: { userId_courseId: { userId, courseId: assignment.courseId } },
    });
    if (!enrollment || enrollment.status !== EnrollmentStatus.ACTIVE) {
      throw new AppError('Active enrollment required', 403, 'ENROLLMENT_REQUIRED');
    }

    const duplicate = await prisma.submission.findUnique({
      where: { assignmentId_userId: { assignmentId: data.assignmentId, userId } },
    });
    if (duplicate) {
      throw new AppError('Assignment already submitted', 409, 'DUPLICATE_SUBMISSION');
    }

    const submission = await prisma.submission.create({
      data: {
        assignmentId: data.assignmentId,
        userId,
        contentUrl: data.contentUrl ?? null,
        textContent: data.textContent ?? null,
        idempotencyKey: data.idempotencyKey ?? null,
      },
    });

    res.status(201).json({ submission });
  } catch (err) {
    next(err);
  }
});

// List pending submissions (Assessor, Instructor, Admin)
router.get(
  '/pending',
  authenticate,
  requireRole(Role.ASSESSOR, Role.INSTRUCTOR, Role.ADMIN),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const submissions = await prisma.submission.findMany({
        where: { gradingState: { in: [GradingState.PENDING, GradingState.RE_EVALUATION_REQUESTED] } },
        include: {
          user: { select: { id: true, fullName: true, email: true } },
          assignment: { select: { id: true, title: true, courseId: true, rubric: true } },
        },
        orderBy: { submittedAt: 'asc' },
      });
      res.json({ submissions });
    } catch (err) {
      next(err);
    }
  }
);

// Grade or re-evaluate submission (Assessor, Instructor, Admin only - never Learner)
router.post(
  '/:id/grade',
  authenticate,
  requireRole(Role.ASSESSOR, Role.INSTRUCTOR, Role.ADMIN),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = gradeSubmissionSchema.parse(req.body);
      const submission = await prisma.submission.findUnique({ where: { id: String(req.params.id) } });
      if (!submission) {
        throw new AppError('Submission not found', 404, 'SUBMISSION_NOT_FOUND');
      }

      for (const r of data.rubricScores) {
        if (r.awardedPoints > r.maxPoints) {
          throw new AppError(`Awarded points exceed maxPoints for criterion: ${r.criterion}`, 400, 'INVALID_RUBRIC_SCORE');
        }
      }

      const totalAwarded = data.rubricScores.reduce((sum, r) => sum + r.awardedPoints, 0);
      const totalMax = data.rubricScores.reduce((sum, r) => sum + r.maxPoints, 0);
      const percentageScore = totalMax > 0 ? Math.round((totalAwarded / totalMax) * 10000) / 100 : 0;

      const updated = await prisma.$transaction(async (tx) => {
        await tx.rubricScore.deleteMany({ where: { submissionId: submission.id } });
        await tx.rubricScore.createMany({
          data: data.rubricScores.map((r) => ({
            submissionId: submission.id,
            criterion: r.criterion,
            maxPoints: r.maxPoints,
            awardedPoints: r.awardedPoints,
            comment: r.comment ?? null,
          })),
        });

        const graded = await tx.submission.update({
          where: { id: submission.id },
          data: {
            gradingState: data.isReEvaluation ? GradingState.RE_EVALUATED : GradingState.GRADED,
            totalScore: percentageScore,
            feedback: data.feedback,
            assessorId: req.user!.userId,
            gradedAt: new Date(),
          },
          include: { rubricScores: true },
        });

        await tx.auditLog.create({
          data: {
            userId: req.user!.userId,
            action: data.isReEvaluation ? 'SUBMISSION_RE_EVALUATED' : 'SUBMISSION_GRADED',
            resource: 'Submission',
            resourceId: submission.id,
            details: { percentageScore },
            correlationId: req.requestId,
          },
        });

        await tx.notification.create({
          data: {
            userId: submission.userId,
            title: 'Submission Graded',
            message: `Your submission was graded with a score of ${percentageScore}%.`,
          },
        });

        return graded;
      });

      res.json({ submission: updated });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
