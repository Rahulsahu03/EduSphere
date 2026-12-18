import request from 'supertest';
import { createApp } from '../app';

const app = createApp();

describe('EduSphere Backend API', () => {
  it('GET /health returns 200 ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.headers['x-request-id']).toBeDefined();
  });

  it('GET /api/v1/auth/me rejects unauthenticated requests with 401', async () => {
    const res = await request(app).get('/api/v1/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('POST /api/v1/courses rejects unauthenticated requests with 401', async () => {
    const res = await request(app).post('/api/v1/courses').send({ title: 'Test' });
    expect(res.status).toBe(401);
  });

  it('GET /api/v1/admin/users rejects unauthenticated requests with 401', async () => {
    const res = await request(app).get('/api/v1/admin/users');
    expect(res.status).toBe(401);
  });
});
