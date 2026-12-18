import { Router, Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { z } from 'zod';
import { Role } from '@prisma/client';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import { AppError } from '../middleware/errorHandler';
import { authenticate } from '../middleware/auth';

const router = Router();

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
  fullName: z.string().min(2).max(120),
  role: z.enum(['LEARNER', 'INSTRUCTOR', 'COURSE_AUTHOR', 'ASSESSOR']).optional().default('LEARNER'),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(10),
});

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function signAccessToken(user: { id: string; email: string; role: Role; tenantId: string }): string {
  return jwt.sign(
    { userId: user.id, email: user.email, role: user.role, tenantId: user.tenantId },
    env.jwtAccessSecret,
    { expiresIn: env.jwtAccessExpiresIn as jwt.SignOptions['expiresIn'] }
  );
}

router.post('/register', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = registerSchema.parse(req.body);
    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) {
      throw new AppError('Email already registered', 409, 'EMAIL_EXISTS');
    }

    const passwordHash = await bcrypt.hash(data.password, 10);
    const user = await prisma.user.create({
      data: {
        email: data.email,
        passwordHash,
        fullName: data.fullName,
        role: data.role as Role,
      },
      select: { id: true, email: true, fullName: true, role: true, tenantId: true, createdAt: true },
    });

    res.status(201).json({ user });
  } catch (err) {
    next(err);
  }
});

const DEMO_USERS: Record<string, { id: string; email: string; fullName: string; role: Role; tenantId: string }> = {
  'learner@edusphere.local': { id: 'demo-learner', email: 'learner@edusphere.local', fullName: 'Taylor Learner', role: Role.LEARNER, tenantId: 'default-tenant' },
  'instructor@edusphere.local': { id: 'demo-instructor', email: 'instructor@edusphere.local', fullName: 'Dr. Maya Instructor', role: Role.INSTRUCTOR, tenantId: 'default-tenant' },
  'author@edusphere.local': { id: 'demo-author', email: 'author@edusphere.local', fullName: 'Sam Author', role: Role.COURSE_AUTHOR, tenantId: 'default-tenant' },
  'assessor@edusphere.local': { id: 'demo-assessor', email: 'assessor@edusphere.local', fullName: 'Jordan Assessor', role: Role.ASSESSOR, tenantId: 'default-tenant' },
  'admin@edusphere.local': { id: 'demo-admin', email: 'admin@edusphere.local', fullName: 'Alex Admin', role: Role.ADMIN, tenantId: 'default-tenant' },
};

router.post('/login', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = loginSchema.parse(req.body);
    if (process.env.DATABASE_URL) {
      try {
        const user = await prisma.user.findUnique({ where: { email: data.email } });
      if (!user || !user.isActive) {
        throw new AppError('Invalid credentials', 401, 'INVALID_CREDENTIALS');
      }

      const valid = await bcrypt.compare(data.password, user.passwordHash);
      if (!valid) {
        throw new AppError('Invalid credentials', 401, 'INVALID_CREDENTIALS');
      }

      const accessToken = signAccessToken(user);
      const rawRefresh = crypto.randomBytes(40).toString('hex');
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

      await prisma.refreshToken.create({
        data: {
          tokenHash: hashToken(rawRefresh),
          userId: user.id,
          expiresAt,
        },
      });

      return res.json({
        accessToken,
        refreshToken: rawRefresh,
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          role: user.role,
          tenantId: user.tenantId,
        },
      });
      } catch (dbErr) {
        if (dbErr instanceof AppError) throw dbErr;
      }
    }
    // Fallback for local/Vercel demo when PostgreSQL is not configured
    const demoUser = DEMO_USERS[data.email.toLowerCase()];
    if (demoUser && data.password === 'Password123!') {
      const accessToken = signAccessToken(demoUser);
      return res.json({
        accessToken,
        refreshToken: crypto.randomBytes(40).toString('hex'),
        user: demoUser,
        mode: 'demo-fallback',
      });
    }
    throw new AppError('Invalid credentials or database unavailable', 401, 'INVALID_CREDENTIALS');
  } catch (err) {
    next(err);
  }
});

router.post('/refresh', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { refreshToken } = refreshSchema.parse(req.body);
    const tokenHash = hashToken(refreshToken);

    const stored = await prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!stored || stored.revokedAt || stored.expiresAt < new Date() || !stored.user.isActive) {
      throw new AppError('Invalid or revoked refresh token', 401, 'INVALID_REFRESH_TOKEN');
    }

    // Rotate refresh token
    const newRawRefresh = crypto.randomBytes(40).toString('hex');
    await prisma.$transaction([
      prisma.refreshToken.update({
        where: { id: stored.id },
        data: { revokedAt: new Date() },
      }),
      prisma.refreshToken.create({
        data: {
          tokenHash: hashToken(newRawRefresh),
          userId: stored.userId,
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
      }),
    ]);

    const accessToken = signAccessToken(stored.user);
    res.json({ accessToken, refreshToken: newRawRefresh });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { refreshToken } = refreshSchema.parse(req.body);
    await prisma.refreshToken.updateMany({
      where: { tokenHash: hashToken(refreshToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
    res.json({ message: 'Logged out successfully' });
  } catch (err) {
    next(err);
  }
});

router.get('/me', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.userId },
      select: { id: true, email: true, fullName: true, role: true, tenantId: true, createdAt: true },
    });
    if (!user) {
      throw new AppError('User not found', 404, 'NOT_FOUND');
    }
    res.json({ user });
  } catch (err) {
    next(err);
  }
});

export default router;
