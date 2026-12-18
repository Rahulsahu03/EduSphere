import { Worker, Queue } from 'bullmq';
import IORedis from 'ioredis';
import { env } from '../config/env';

const connection = new IORedis(env.redisUrl, { maxRetriesPerRequest: null });

export const notificationQueue = new Queue('edusphere-notifications', { connection });

export function startNotificationWorker() {
  const worker = new Worker(
    'edusphere-notifications',
    async (job) => {
      const { userId, title, message, idempotencyKey } = job.data as {
        userId: string;
        title: string;
        message: string;
        idempotencyKey?: string;
      };
      console.log(`[Worker] Processing notification for ${userId}: ${title} (key=${idempotencyKey || 'none'})`);
      return { delivered: true, userId, title, message };
    },
    {
      connection,
      concurrency: 5,
    }
  );

  worker.on('failed', (job, err) => {
    console.error(`[Worker] Job ${job?.id} failed:`, err.message);
  });

  return worker;
}
