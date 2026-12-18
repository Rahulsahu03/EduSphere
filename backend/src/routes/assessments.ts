import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { EnrollmentStatus, Role } from '@prisma/client';
import { prisma } from '../config/prisma';
import { authenticate, requireRole } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';

const router = Router();

const createAssessmentSchema = z.object({
  courseId: z.string().uuid(),
  title: z.string().min(3).max(200),
  maxAttempts: z.number().int().min(1).max(20).optional().default(3),
  passingScore: z.number().min(0).max(100).optional().default(70),
  dueDate: z.string().datetime().optional().nullable(),
  questions: z
    .array(
      z.object({
        id: z.string(),
        prompt: z.string(),
        options: z.array(z.string()).min(2),
        correctIndex: z.number().int().min(0),
        points: z.number().positive().optional().default(1),
      })
    )
    .min(1),
});

const submitAttemptSchema = z.object({
  answers: z.record(z.string(), z.number().int().min(0)),
  idempotencyKey: z.string().min(4).max(128).optional(),
});

// Create assessment + initial version (Instructor, Course Author, Admin)
router.post(
  '/',
  authenticate,
  requireRole(Role.INSTRUCTOR, Role.COURSE_AUTHOR, Role.ADMIN),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = createAssessmentSchema.parse(req.body);
      const course = await prisma.course.findUnique({ where: { id: data.courseId } });
      if (!course) {
        throw new AppError('Course not found', 404, 'COURSE_NOT_FOUND');
      }

      const assessment = await prisma.$transaction(async (tx) => {
        const created = await tx.assessment.create({
          data: {
            courseId: data.courseId,
            title: data.title,
            maxAttempts: data.maxAttempts,
            passingScore: data.passingScore,
            dueDate: data.dueDate ? new Date(data.dueDate) : null,
          },
        });

        await tx.assessmentVersion.create({
          data: {
            assessmentId: created.id,
            version: 1,
            questions: data.questions,
            isActive: true,
          },
        });

        return created;
      });

      res.status(201).json({ assessment });
    } catch (err) {
      next(err);
    }
  }
);

// Get assessment (sanitizes correctIndex for learners)
router.get('/:id', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const assessment = await prisma.assessment.findUnique({
      where: { id: String(req.params.id) },
      include: {
        versions: { where: { isActive: true }, orderBy: { version: 'desc' }, take: 1 },
      },
    });
    if (!assessment) {
      throw new AppError('Assessment not found', 404, 'ASSESSMENT_NOT_FOUND');
    }

    const activeVersion = assessment.versions[0];
    const isLearner = req.user!.role === Role.LEARNER;
    const questions = Array.isArray(activeVersion?.questions)
      ? (activeVersion.questions as Array<Record<string, unknown>>).map((q) =>
          isLearner ? { id: q.id, prompt: q.prompt, options: q.options, points: q.points } : q
        )
      : [];

    res.json({
      assessment: {
        id: assessment.id,
        courseId: assessment.courseId,
        title: assessment.title,
        maxAttempts: assessment.maxAttempts,
        passingScore: assessment.passingScore,
        dueDate: assessment.dueDate,
        versionId: activeVersion?.id,
        questions,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Submit assessment attempt (enforces enrollment, deadline, attempt limits, idempotency)
router.post('/:id/attempts', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = submitAttemptSchema.parse(req.body);
    const userId = req.user!.userId;
    const assessmentId = String(req.params.id);

    if (data.idempotencyKey) {
      const existingAttempt = await prisma.assessmentAttempt.findUnique({
        where: { idempotencyKey: data.idempotencyKey },
      });
      if (existingAttempt) {
        return res.status(200).json({ attempt: existingAttempt, idempotent: true });
      }
    }

    const assessment = await prisma.assessment.findUnique({
      where: { id: assessmentId },
      include: {
        versions: { where: { isActive: true }, orderBy: { version: 'desc' }, take: 1 },
      },
    });
    if (!assessment || assessment.versions.length === 0) {
      throw new AppError('Assessment or active version not found', 404, 'ASSESSMENT_NOT_FOUND');
    }

    // Enrollment check
    const enrollment = await prisma.enrollment.findUnique({
      where: { userId_courseId: { userId, courseId: assessment.courseId } },
    });
    if (!enrollment || enrollment.status !== EnrollmentStatus.ACTIVE) {
      throw new AppError('Active enrollment required to take assessment', 403, 'ENROLLMENT_REQUIRED');
    }

    // Deadline check
    if (assessment.dueDate && assessment.dueDate < new Date()) {
      throw new AppError('Assessment deadline has passed', 403, 'DEADLINE_PASSED');
    }

    const activeVersion = assessment.versions[0];
    const questions = activeVersion.questions as Array<{
      id: string;
      correctIndex: number;
      points?: number;
    }>;

    // Deterministic MCQ grading
    let earnedPoints = 0;
    let totalPoints = 0;
    for (const q of questions) {
      const pts = q.points ?? 1;
      totalPoints += pts;
      if (data.answers[q.id] === q.correctIndex) {
        earnedPoints += pts;
      }
    }
    const score = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 10000) / 100 : 0;
    const passed = score >= assessment.passingScore;

    const attempt = await prisma.$transaction(async (tx) => {
      const attemptCount = await tx.assessmentAttempt.count({
        where: { assessmentId, userId },
      });

      if (attemptCount >= assessment.maxAttempts) {
        throw new AppError('Maximum assessment attempts exceeded', 403, 'ATTEMPT_LIMIT_EXCEEDED');
      }

      return tx.assessmentAttempt.create({
        data: {
          assessmentId,
          assessmentVersionId: activeVersion.id,
          userId,
          attemptNumber: attemptCount + 1,
          answers: data.answers,
          score,
          passed,
          idempotencyKey: data.idempotencyKey ?? null,
        },
      });
    });

    res.status(201).json({ attempt });
  } catch (err) {
    next(err);
  }
});

export default router;
