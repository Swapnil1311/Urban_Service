const mongoose = require('mongoose');
const { escapeRegex } = require('../../src/utils/regex');
const { getPagination, buildMeta } = require('../../src/utils/pagination');
const { signAccessToken, verifyAccessToken } = require('../../src/services/token.service');
const authSchemas = require('../../src/validators/auth.validator');
const serviceSchemas = require('../../src/validators/service.validator');
const { errorHandler } = require('../../src/middlewares/errorHandler');
const ApiError = require('../../src/utils/ApiError');

describe('utils', () => {
  test('escapeRegex makes user text literal', () => {
    const pattern = new RegExp(escapeRegex('a.*(b+)?'));
    expect(pattern.test('a.*(b+)?')).toBe(true);
    expect(pattern.test('aXXXbbb')).toBe(false);
  });

  test('pagination', () => {
    expect(getPagination({ page: 3, limit: 10 })).toEqual({ page: 3, limit: 10, skip: 20 });
    expect(buildMeta({ page: 1, limit: 10 }, 25)).toEqual({
      page: 1,
      limit: 10,
      total: 25,
      totalPages: 3,
    });
    expect(buildMeta({ page: 1, limit: 10 }, 0).totalPages).toBe(1);
  });
});

describe('tokens', () => {
  test('round trip keeps id and role', () => {
    const id = new mongoose.Types.ObjectId();
    const payload = verifyAccessToken(signAccessToken({ _id: id, role: 'provider' }));
    expect(payload.sub).toBe(String(id));
    expect(payload.role).toBe('provider');
  });

  test('tampered tokens fail', () => {
    const token = signAccessToken({ _id: new mongoose.Types.ObjectId(), role: 'customer' });
    expect(() => verifyAccessToken(`${token}x`)).toThrow();
  });
});

describe('validators', () => {
  test('register normalises input and defaults the role', () => {
    const data = authSchemas.register.parse({
      name: '  Asha  ',
      email: '  Asha@Example.COM ',
      password: 'Passw0rd!',
      phone: 9876543210,
      extra: 'dropped',
    });
    expect(data).toEqual({
      name: 'Asha',
      email: 'asha@example.com',
      password: 'Passw0rd!',
      phone: '9876543210',
      role: 'customer',
    });
  });

  test('passwords need a letter and a number', () => {
    expect(authSchemas.register.shape.password.safeParse('abcdefgh').success).toBe(false);
    expect(authSchemas.register.shape.password.safeParse('12345678').success).toBe(false);
    expect(authSchemas.register.shape.password.safeParse('abcd1234').success).toBe(true);
  });

  test('service price arrives as text from forms and becomes a number', () => {
    const id = '65ccb8aa9a50ad86fbda41ae';
    const data = serviceSchemas.createService.parse({
      name: 'Fan fitting',
      category: id,
      subCategory: id,
      type: id,
      price: '249',
      city: 'Surat',
      state: 'Gujarat',
    });
    expect(data.price).toBe(249);
  });

  test('isActive accepts booleans and text', () => {
    expect(serviceSchemas.updateService.parse({ isActive: false }).isActive).toBe(false);
    expect(serviceSchemas.updateService.parse({ isActive: 'true' }).isActive).toBe(true);
  });
});

describe('error handler', () => {
  function run(err) {
    const res = { statusCode: 0, body: null };
    res.status = (code) => ((res.statusCode = code), res);
    res.json = (body) => ((res.body = body), res);
    errorHandler(err, { method: 'GET', originalUrl: '/x' }, res, () => {});
    return res;
  }

  test('ApiError keeps its status and details', () => {
    const res = run(ApiError.badRequest('Nope', [{ field: 'a', message: 'b' }]));
    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({
      success: false,
      message: 'Nope',
      details: [{ field: 'a', message: 'b' }],
    });
  });

  test('duplicate key becomes 409', () => {
    const res = run({ code: 11000, keyValue: { email: 'a@b.c' } });
    expect(res.statusCode).toBe(409);
    expect(res.body.message).toMatch(/email/);
  });

  test('bad ObjectId becomes 400', () => {
    const err = new mongoose.Error.CastError('ObjectId', 'abc', '_id');
    expect(run(err).statusCode).toBe(400);
  });

  test('unknown errors become a generic 500', () => {
    const res = run(new Error('database password is hunter2'));
    expect(res.statusCode).toBe(500);
    expect(res.body.message).toBe('Something went wrong on our side');
  });
});
