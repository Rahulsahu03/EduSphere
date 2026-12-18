import dotenv from 'dotenv';
dotenv.config();

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '4000', 10),
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000',
  databaseUrl: process.env.DATABASE_URL || 'postgresql://edusphere:edusphere_dev_pass@localhost:5432/edusphere?schema=public',
  redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET || 'dev-access-secret-change-in-production-32chars',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || 'dev-refresh-secret-change-in-production-32chars',
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  pythonServiceUrl: process.env.PYTHON_SERVICE_URL || 'http://localhost:8000',
  aiEnabled: process.env.AI_ENABLED !== 'false',
  aiProvider: process.env.AI_PROVIDER || 'mock',
  aiModel: process.env.AI_MODEL || 'gpt-4o-mini',
  openaiApiKey: process.env.OPENAI_API_KEY || '',
  openaiBaseUrl: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
  aiMaxTokens: parseInt(process.env.AI_MAX_TOKENS || '1024', 10),
  aiTimeoutMs: parseInt(process.env.AI_TIMEOUT_MS || '15000', 10),
  paymentWebhookSecret: process.env.PAYMENT_WEBHOOK_SECRET || 'whsec_sandbox_secret_key',
};
