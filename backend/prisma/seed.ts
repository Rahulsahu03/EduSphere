import { PrismaClient, Role, CourseStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash('Password123!', 10);

  const users = await Promise.all([
    prisma.user.upsert({
      where: { email: 'admin@edusphere.local' },
      update: {},
      create: { email: 'admin@edusphere.local', fullName: 'Alex Admin', role: Role.ADMIN, passwordHash },
    }),
    prisma.user.upsert({
      where: { email: 'instructor@edusphere.local' },
      update: {},
      create: { email: 'instructor@edusphere.local', fullName: 'Dr.Maya Instructor', role: Role.INSTRUCTOR, passwordHash },
    }),
    prisma.user.upsert({
      where: { email: 'author@edusphere.local' },
      update: {},
      create: { email: 'author@edusphere.local', fullName: 'Sam Author', role: Role.COURSE_AUTHOR, passwordHash },
    }),
    prisma.user.upsert({
      where: { email: 'assessor@edusphere.local' },
      update: {},
      create: { email: 'assessor@edusphere.local', fullName: 'Jordan Assessor', role: Role.ASSESSOR, passwordHash },
    }),
    prisma.user.upsert({
      where: { email: 'learner@edusphere.local' },
      update: {},
      create: { email: 'learner@edusphere.local', fullName: 'Taylor Learner', role: Role.LEARNER, passwordHash },
    }),
  ]);

  const [, instructor, author] = users;

  const course = await prisma.course.upsert({
    where: { slug: 'fullstack-typescript-foundations' },
    update: {},
    create: {
      title: 'Full-Stack TypeScript & Distributed Systems',
      slug: 'fullstack-typescript-foundations',
      description: 'Master TypeScript, Express.js, PostgreSQL, and FastAPI in production-grade architectures.',
      status: CourseStatus.PUBLISHED,
      priceCents: 0,
      instructorId: instructor.id,
      authorId: author.id,
      topics: {
        create: [
          {
            title: 'Module 1: Architecture & Data Modeling',
            orderIndex: 1,
            lessons: {
              create: [
                {
                  title: '1.1 Service Boundaries & PostgreSQL',
                  content: 'Learn how to design normalized PostgreSQL schemas with transactions and constraints.',
                  orderIndex: 1,
                  durationMins: 20,
                },
                {
                  title: '1.2 Role-Based Access Control (RBAC)',
                  content: 'Enforce server-side authorization for learners, instructors, authors, assessors, and admins.',
                  orderIndex: 2,
                  durationMins: 25,
                },
              ],
            },
          },
        ],
      },
    },
  });

  await prisma.documentChunk.create({
    data: {
      sourceType: 'COURSE',
      sourceId: course.id,
      title: course.title,
      content: 'EduSphere courses enforce sequential lesson unlocking, server-side RBAC, and deterministic MCQ grading.',
      embedding: [0.1, 0.2, 0.3, 0.4],
      accessRoles: ['LEARNER', 'INSTRUCTOR', 'COURSE_AUTHOR', 'ASSESSOR', 'ADMIN'],
    },
  });

  console.log('Seeded EduSphere database successfully.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
