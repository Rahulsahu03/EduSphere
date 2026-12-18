import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { Role } from '@prisma/client';
import { prisma } from '../config/prisma';
import { authenticate, requireRole } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';

const router = Router();

const updateRoleSchema = z.object({
  role: z.enum(['LEARNER', 'INSTRUCTOR', 'COURSE_AUTHOR', 'ASSESSOR', 'ADMIN']),
  isActive: z.boolean().optional(),
});

router.use(authenticate, requireRole(Role.ADMIN));

// List users
router.get('/users', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = Math.max(1, parseInt((req.query.page as string) || '1', 10));
    const limit = Math.min(50, Math.max(1, parseInt((req.query.limit as string) || '20', 10)));

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: { id: true, email: true, fullName: true, role: true, isActive: true, createdAt: true },
      }),
      prisma.user.count(),
    ]);

    res.json({ users, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
  } catch (err) {
    next(err);
  }
});

// Update user role/status
router.patch('/users/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = updateRoleSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { id: String(req.params.id) } });
    if (!user) {
      throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        role: data.role as Role,
        ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
      },
      select: { id: true, email: true, fullName: true, role: true, isActive: true },
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user!.userId,
        action: 'USER_ROLE_UPDATED',
        resource: 'User',
        resourceId: user.id,
        details: { newRole: data.role, isActive: data.isActive },
        correlationId: req.requestId,
      },
    });

    res.json({ user: updated });
  } catch (err) {
    next(err);
  }
});

// Platform reporting & system monitoring
router.get('/reports/overview', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const [totalUsers, totalCourses, totalEnrollments, totalCertificates, pendingSubmissions, recentAuditLogs] =
      await Promise.all([
        prisma.user.count(),
        prisma.course.count(),
        prisma.enrollment.count(),
        prisma.certificate.count(),
        prisma.submission.count({ where: { gradingState: 'PENDING' } }),
        prisma.auditLog.findMany({ take: 20, orderBy: { createdAt: 'desc' } }),
      ]);

    res.json({
      metrics: {
        totalUsers,
        totalCourses,
        totalEnrollments,
        totalCertificates,
        pendingSubmissions,
      },
      recentAuditLogs,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
