/**
 * HTTP-level checks that need no database: routing, security headers,
 * authentication guards and input validation (which all run before any query).
 */
const request = require('supertest');
const { createApp } = require('../../src/app');

const app = createApp();

describe('app basics', () => {
  test('GET /api/health reports status', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ success: true, data: { database: 'disconnected' } });
  });

  test('unknown routes return a JSON 404', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ success: false, message: 'Route not found: GET /api/nope' });
  });

  test('old URLs from the previous API are gone', async () => {
    const res = await request(app).get('/users/user');
    expect(res.status).toBe(404);
  });

  test('malformed JSON returns 400, not 500', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": ');
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Request body is not valid JSON');
  });

  test('security headers are set by helmet', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  test('CORS allows the configured frontend only', async () => {
    const allowed = await request(app).get('/api/health').set('Origin', 'http://localhost:3000');
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:3000');
    const other = await request(app).get('/api/health').set('Origin', 'https://evil.example');
    expect(other.headers['access-control-allow-origin']).toBeUndefined();
  });
});

describe('authentication guard', () => {
  test.each([
    ['get', '/api/auth/me'],
    ['get', '/api/bookings'],
    ['post', '/api/bookings'],
    ['get', '/api/addresses'],
    ['get', '/api/users'],
    ['post', '/api/categories'],
    ['post', '/api/services'],
  ])('%s %s requires a token', async (method, url) => {
    const res = await request(app)[method](url);
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  test('a forged or garbage token is rejected', async () => {
    const res = await request(app).get('/api/auth/me').set('Authorization', 'Bearer not.a.token');
    expect(res.status).toBe(401);
    expect(res.body.message).toMatch(/invalid or has expired/);
  });

  test('a token signed with another secret is rejected', async () => {
    const jwt = require('jsonwebtoken');
    const token = jwt.sign({ role: 'admin' }, 'some-other-secret-value-1234567890', {
      subject: '65ccb8aa9a50ad86fbda41ae',
    });
    const res = await request(app).get('/api/users').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(401);
  });
});

describe('input validation', () => {
  test('register rejects bad email, weak password and short phone, listing every problem', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'A', email: 'nope', password: 'short', phone: '123' });
    expect(res.status).toBe(400);
    const fields = res.body.details.map((d) => d.field);
    expect(fields).toEqual(
      expect.arrayContaining(['body.name', 'body.email', 'body.password', 'body.phone']),
    );
  });

  test('nobody can register as admin', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Mallory',
      email: 'mallory@test.local',
      password: 'Passw0rd!',
      phone: '9876543210',
      role: 'admin',
    });
    expect(res.status).toBe(400);
    expect(res.body.details[0].field).toBe('body.role');
  });

  test('NoSQL injection objects are rejected at login', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: { $ne: null }, password: { $ne: null } });
    expect(res.status).toBe(400);
  });

  test('invalid ids in the URL return 400', async () => {
    const res = await request(app).get('/api/services/not-an-id');
    expect(res.status).toBe(400);
    expect(res.body.details[0].field).toBe('params.id');
  });

  test('list limits are capped', async () => {
    const res = await request(app).get('/api/services?limit=5000');
    expect(res.status).toBe(400);
  });

  test('minPrice greater than maxPrice is rejected', async () => {
    const res = await request(app).get('/api/services?minPrice=500&maxPrice=100');
    expect(res.status).toBe(400);
    expect(res.body.details[0].message).toMatch(/minPrice/);
  });
});
