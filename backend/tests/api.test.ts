import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';

const app = createApp();

describe('API edge behavior', () => {
  it('rejects unauthenticated access with the shared error shape', async () => {
    const response = await request(app).get('/api/escrows');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHENTICATED');
    expect(typeof response.body.requestId).toBe('string');
  });

  it('returns a uniform 404 for unknown routes', async () => {
    const response = await request(app).get('/api/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
    expect(response.body.requestId).toBeTruthy();
  });

  it('echoes a provided request id', async () => {
    const response = await request(app)
      .get('/api/does-not-exist')
      .set('X-Request-Id', 'test-request-id');

    expect(response.headers['x-request-id']).toBe('test-request-id');
    expect(response.body.requestId).toBe('test-request-id');
  });

  it('rejects unsafe requests from an untrusted origin', async () => {
    const response = await request(app)
      .post('/api/auth/sign-in/email')
      .set('Origin', 'https://evil.example')
      .send({ email: 'a@b.com', password: 'password1234' });

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
  });

  it('allows the configured front-end origin through CORS', async () => {
    const response = await request(app)
      .get('/api/does-not-exist')
      .set('Origin', 'http://localhost:3000');

    expect(response.headers['access-control-allow-origin']).toBe('http://localhost:3000');
    expect(response.headers['access-control-allow-credentials']).toBe('true');
  });
});
