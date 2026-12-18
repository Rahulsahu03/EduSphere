import { Router, Request, Response, NextFunction } from 'express';
import { EnrollmentStatus } from '@prisma/client';
import { prisma } from '../config/prisma';
import { authenticate } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';

const router = Router();

// Get course progress & sequential lesson unlock status
router.get('/courses/:courseId', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.userId;
    const courseId = String(req.params.courseId);

    const enrollment = await prisma.enrollment.findUnique({
      where: { userId_courseId: { userId, courseId } },
    });
    if (!enrollment || enrollment.status === EnrollmentStatus.PENDING_PAYMENT) {
      throw new AppError('Active enrollment required to access course progress', 403, 'ENROLLMENT_REQUIRED');
    }

    const topics = await prisma.topic.findMany({
      where: { courseId },
      orderBy: { orderIndex: 'asc' },
      include: { lessons: { orderBy: { orderIndex: 'asc' } } },
    });

    const orderedLessons = topics.flatMap((t) => t.lessons);
    const progressRecords = await prisma.lessonProgress.findMany({
      where: { userId, lessonId: { in: orderedLessons.map((l) => l.id) } },
    });
    const completedSet = new Set(progressRecords.filter((p) => p.completed).map((p) => p.lessonId));

    let previousCompleted = true;
    const lessonsWithState = orderedLessons.map((lesson) => {
      const completed = completedSet.has(lesson.id);
      const unlocked = previousCompleted;
      previousCompleted = completed;
      return {
        lessonId: lesson.id,
        title: lesson.title,
        unlocked,
        completed,
      };
    });

    const completedCount = lessonsWithState.filter((l) => l.completed).length;
    const totalCount = lessonsWithState.length;
    const completionPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

    res.json({
      courseId,
      completedCount,
      totalCount,
      completionPercent,
      lessons: lessonsWithState,
    });
  } catch (err) {
    next(err);
  }
});

// Complete a lesson (enforces sequential unlocking on server)
router.post('/lessons/:lessonId/complete', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.userId;
    const lessonId = String(req.params.lessonId);

    const lesson = await prisma.lesson.findUnique({
      where: { id: lessonId },
      include: { topic: true },
    });
    if (!lesson) {
      throw new AppError('Lesson not found', 404, 'LESSON_NOT_FOUND');
    }

    const courseId = lesson.topic.courseId;
    const enrollment = await prisma.enrollment.findUnique({
      where: { userId_courseId: { userId, courseId } },
    });
    if (!enrollment || enrollment.status !== EnrollmentStatus.ACTIVE) {
      throw new AppError('Active enrollment required', 403, 'ENROLLMENT_REQUIRED');
    }

    // Sequential unlock check: all prior lessons must be completed
    const topics = await prisma.topic.findMany({
      where: { courseId },
      orderBy: { orderIndex: 'asc' },
      include: { lessons: { orderBy: { orderIndex: 'asc' } } },
    });
    const orderedLessons = topics.flatMap((t) => t.lessons);
    const currentIndex = orderedLessons.findIndex((l) => l.id === lessonId);

    if (currentIndex > 0) {
      const prevLesson = orderedLessons[currentIndex - 1];
      const prevProgress = await prisma.lessonProgress.findUnique({
        where: { userId_lessonId: { userId, lessonId: prevLesson.id } },
      });
      if (!prevProgress || !prevProgress.completed) {
        throw new AppError(
          'Previous lesson must be completed before unlocking this lesson',
          403,
          'LESSON_LOCKED'
        );
      }
    }

    const progress = await prisma.lessonProgress.upsert({
      where: { userId_lessonId: { userId, lessonId } },
      update: { completed: true, completedAt: new Date() },
      create: { userId, lessonId, completed: true, completedAt: new Date() },
    });

    res.json({ progress });
  } catch (err) {
    next(err);
  }
});

export default router;
