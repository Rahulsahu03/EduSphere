import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { CourseStatus, Role } from '@prisma/client';
import { prisma } from '../config/prisma';
import { authenticate, requireRole } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';

const router = Router();

const createCourseSchema = z.object({
  title: z.string().min(3).max(200),
  slug: z.string().min(3).max(120).regex(/^[a-z0-9-]+$/),
  description: z.string().min(10).max(5000),
  priceCents: z.number().int().min(0).optional().default(0),
  prerequisiteCourseIds: z.array(z.string().uuid()).optional().default([]),
});

const updateCourseSchema = z.object({
  title: z.string().min(3).max(200).optional(),
  description: z.string().min(10).max(5000).optional(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).optional(),
  priceCents: z.number().int().min(0).optional(),
  changeSummary: z.string().min(3).max(500).optional(),
});

const createTopicSchema = z.object({
  title: z.string().min(2).max(200),
  orderIndex: z.number().int().min(1),
});

const createLessonSchema = z.object({
  title: z.string().min(2).max(200),
  content: z.string().min(5),
  videoUrl: z.string().url().optional().nullable(),
  orderIndex: z.number().int().min(1),
  durationMins: z.number().int().min(1).max(600).optional().default(15),
});

// List courses (paginated, filtered)
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = Math.max(1, parseInt((req.query.page as string) || '1', 10));
    const limit = Math.min(50, Math.max(1, parseInt((req.query.limit as string) || '20', 10)));
    const status = req.query.status as CourseStatus | undefined;
    const search = (req.query.search as string) || '';

    const where = {
      ...(status ? { status } : { status: CourseStatus.PUBLISHED }),
      ...(search
        ? {
            OR: [
              { title: { contains: search, mode: 'insensitive' as const } },
              { description: { contains: search, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    };

    const [courses, total] = await Promise.all([
      prisma.course.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          instructor: { select: { id: true, fullName: true } },
          author: { select: { id: true, fullName: true } },
          _count: { select: { topics: true, enrollments: true } },
        },
      }),
      prisma.course.count({ where }),
    ]);

    res.json({ courses, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
  } catch (err) {
    next(err);
  }
});

// Get course details with topics, lessons, prerequisites
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const course = await prisma.course.findUnique({
      where: { id: String(req.params.id) },
      include: {
        instructor: { select: { id: true, fullName: true, email: true } },
        author: { select: { id: true, fullName: true } },
        prerequisites: { include: { prerequisiteCourse: { select: { id: true, title: true, slug: true } } } },
        topics: {
          orderBy: { orderIndex: 'asc' },
          include: {
            lessons: { orderBy: { orderIndex: 'asc' } },
          },
        },
        assessments: { select: { id: true, title: true, maxAttempts: true, passingScore: true, dueDate: true } },
        assignments: { select: { id: true, title: true, description: true, dueDate: true, rubric: true } },
      },
    });

    if (!course) {
      throw new AppError('Course not found', 404, 'COURSE_NOT_FOUND');
    }

    res.json({ course });
  } catch (err) {
    next(err);
  }
});

// Create course (Instructor, Course Author, Admin)
router.post(
  '/',
  authenticate,
  requireRole(Role.INSTRUCTOR, Role.COURSE_AUTHOR, Role.ADMIN),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = createCourseSchema.parse(req.body);
      const existing = await prisma.course.findUnique({ where: { slug: data.slug } });
      if (existing) {
        throw new AppError('Course slug already exists', 409, 'SLUG_EXISTS');
      }

      const course = await prisma.$transaction(async (tx) => {
        const created = await tx.course.create({
          data: {
            title: data.title,
            slug: data.slug,
            description: data.description,
            priceCents: data.priceCents,
            instructorId: req.user!.userId,
            authorId: req.user!.userId,
            tenantId: req.user!.tenantId,
          },
        });

        if (data.prerequisiteCourseIds.length > 0) {
          await tx.coursePrerequisite.createMany({
            data: data.prerequisiteCourseIds.map((prereqId) => ({
              courseId: created.id,
              prerequisiteCourseId: prereqId,
            })),
          });
        }

        await tx.courseChangeHistory.create({
          data: {
            courseId: created.id,
            version: 1,
            changedBy: req.user!.userId,
            summary: 'Initial course creation',
          },
        });

        return created;
      });

      res.status(201).json({ course });
    } catch (err) {
      next(err);
    }
  }
);

// Update course with ownership verification & version bump
router.patch(
  '/:id',
  authenticate,
  requireRole(Role.INSTRUCTOR, Role.COURSE_AUTHOR, Role.ADMIN),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = updateCourseSchema.parse(req.body);
      const course = await prisma.course.findUnique({ where: { id: String(req.params.id) } });
      if (!course) {
        throw new AppError('Course not found', 404, 'COURSE_NOT_FOUND');
      }

      const isOwner = course.instructorId === req.user!.userId || course.authorId === req.user!.userId;
      if (!isOwner && req.user!.role !== Role.ADMIN) {
        throw new AppError('Only course owner or admin can update this course', 403, 'FORBIDDEN');
      }

      const updated = await prisma.$transaction(async (tx) => {
        const nextVersion = course.version + 1;
        const result = await tx.course.update({
          where: { id: course.id },
          data: {
            ...(data.title ? { title: data.title } : {}),
            ...(data.description ? { description: data.description } : {}),
            ...(data.status ? { status: data.status as CourseStatus } : {}),
            ...(data.priceCents !== undefined ? { priceCents: data.priceCents } : {}),
            version: nextVersion,
          },
        });

        await tx.courseChangeHistory.create({
          data: {
            courseId: course.id,
            version: nextVersion,
            changedBy: req.user!.userId,
            summary: data.changeSummary || 'Course metadata updated',
          },
        });

        return result;
      });

      res.json({ course: updated });
    } catch (err) {
      next(err);
    }
  }
);

// Add topic to course
router.post(
  '/:id/topics',
  authenticate,
  requireRole(Role.INSTRUCTOR, Role.COURSE_AUTHOR, Role.ADMIN),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = createTopicSchema.parse(req.body);
      const course = await prisma.course.findUnique({ where: { id: String(req.params.id) } });
      if (!course) {
        throw new AppError('Course not found', 404, 'COURSE_NOT_FOUND');
      }

      const isOwner = course.instructorId === req.user!.userId || course.authorId === req.user!.userId;
      if (!isOwner && req.user!.role !== Role.ADMIN) {
        throw new AppError('Forbidden', 403, 'FORBIDDEN');
      }

      const topic = await prisma.topic.create({
        data: {
          courseId: course.id,
          title: data.title,
          orderIndex: data.orderIndex,
        },
      });

      res.status(201).json({ topic });
    } catch (err) {
      next(err);
    }
  }
);

// Add lesson to topic
router.post(
  '/:courseId/topics/:topicId/lessons',
  authenticate,
  requireRole(Role.INSTRUCTOR, Role.COURSE_AUTHOR, Role.ADMIN),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = createLessonSchema.parse(req.body);
      const topic = await prisma.topic.findUnique({
        where: { id: String(req.params.topicId) },
        include: { course: true },
      });
      if (!topic || topic.courseId !== req.params.courseId) {
        throw new AppError('Topic not found in course', 404, 'TOPIC_NOT_FOUND');
      }

      const isOwner = topic.course.instructorId === req.user!.userId || topic.course.authorId === req.user!.userId;
      if (!isOwner && req.user!.role !== Role.ADMIN) {
        throw new AppError('Forbidden', 403, 'FORBIDDEN');
      }

      const lesson = await prisma.lesson.create({
        data: {
          topicId: topic.id,
          title: data.title,
          content: data.content,
          videoUrl: data.videoUrl ?? null,
          orderIndex: data.orderIndex,
          durationMins: data.durationMins,
        },
      });

      res.status(201).json({ lesson });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
