import { createApp } from './app';
import { env } from './config/env';
import { prisma } from './config/prisma';

const app = createApp();

if (!process.env.VERCEL) {
  const server = app.listen(env.port, () => {
    console.log(`EduSphere Backend API listening on port ${env.port}`);
  });

  async function shutdown(signal: string) {
    console.log(`Received ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  }

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

export default app;
