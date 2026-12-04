jest.mock('../../src/services/mail.service', () => {
  const actual = jest.requireActual('../../src/services/mail.service');
  return { ...actual, sendMailInBackground: jest.fn() };
});

const { useTestDatabase } = require('../setup/db');
const { api, createAccount } = require('../helpers');
const { sendMailInBackground } = require('../../src/services/mail.service');
const User = require('../../src/models/User');

useTestDatabase();

const newUser = {
  name: 'Asha Shah',
  email: 'Asha@Example.com',
  password: 'Passw0rd!',
  phone: '9876543210',
};

describe('register and login', () => {
  test('register returns the account and a token, never the password', async () => {
    const res = await api().post('/api/auth/register').send(newUser);
    expect(res.status).toBe(201);
    expect(res.body.data.user).toMatchObject({ email: 'asha@example.com', role: 'customer' });
    expect(res.body.data.user.password).toBeUndefined();
    expect(res.body.data.token).toEqual(expect.any(String));

    const stored = await User.findOne({ email: 'asha@example.com' }).select('+password');
    expect(stored.password).not.toBe(newUser.password);
    expect(stored.password).toMatch(/^\$2[aby]\$/); // bcrypt hash
    expect(sendMailInBackground).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'asha@example.com' }),
    );
  });

  test('providers can self-register', async () => {
    const res = await api()
      .post('/api/auth/register')
      .send({ ...newUser, role: 'provider' });
    expect(res.body.data.user.role).toBe('provider');
  });

  test('duplicate email or phone gives 409', async () => {
    await api().post('/api/auth/register').send(newUser);
    const sameEmail = await api()
      .post('/api/auth/register')
      .send({ ...newUser, phone: '9999999999' });
    expect(sameEmail.status).toBe(409);
    const samePhone = await api()
      .post('/api/auth/register')
      .send({ ...newUser, email: 'other@example.com' });
    expect(samePhone.status).toBe(409);
  });

  test('login works with any email casing and the token opens /me', async () => {
    await api().post('/api/auth/register').send(newUser);
    const login = await api()
      .post('/api/auth/login')
      .send({ email: 'ASHA@example.com', password: newUser.password });
    expect(login.status).toBe(200);

    const me = await api()
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${login.body.data.token}`);
    expect(me.status).toBe(200);
    expect(me.body.data.email).toBe('asha@example.com');
  });

  test('wrong password and unknown email give the same answer', async () => {
    await api().post('/api/auth/register').send(newUser);
    const wrongPassword = await api()
      .post('/api/auth/login')
      .send({ email: newUser.email, password: 'Wrong1234' });
    const unknownEmail = await api()
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'Wrong1234' });
    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.message).toBe(unknownEmail.body.message);
  });

  test('deactivated accounts cannot log in or use old tokens', async () => {
    const { user, auth } = await createAccount('customer');
    await User.updateOne({ _id: user._id }, { isActive: false });

    const login = await api()
      .post('/api/auth/login')
      .send({ email: user.email, password: 'Passw0rd!' });
    expect(login.status).toBe(403);
    const me = await api().get('/api/auth/me').set(auth);
    expect(me.status).toBe(401);
  });
});

describe('profile', () => {
  test('update name and phone, but not role or email', async () => {
    const { auth } = await createAccount('customer');
    const res = await api()
      .patch('/api/auth/me')
      .set(auth)
      .send({ name: 'New Name', phone: '9123456780', role: 'admin', email: 'x@y.z' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      name: 'New Name',
      phone: '9123456780',
      role: 'customer',
    });
    expect(res.body.data.email).not.toBe('x@y.z');
  });

  test('change password needs the current one', async () => {
    const { user, auth } = await createAccount('customer');
    const wrong = await api()
      .patch('/api/auth/me/password')
      .set(auth)
      .send({ currentPassword: 'nope', newPassword: 'NewPassw0rd' });
    expect(wrong.status).toBe(400);

    const same = await api()
      .patch('/api/auth/me/password')
      .set(auth)
      .send({ currentPassword: 'Passw0rd!', newPassword: 'Passw0rd!' });
    expect(same.status).toBe(400);
    expect(same.body.details[0].field).toBe('body.newPassword');

    const ok = await api()
      .patch('/api/auth/me/password')
      .set(auth)
      .send({ currentPassword: 'Passw0rd!', newPassword: 'NewPassw0rd' });
    expect(ok.status).toBe(200);
    const login = await api()
      .post('/api/auth/login')
      .send({ email: user.email, password: 'NewPassw0rd' });
    expect(login.status).toBe(200);
  });
});

describe('forgot and reset password', () => {
  function lastCode() {
    const { text } = sendMailInBackground.mock.calls.at(-1)[0];
    return text.match(/\b(\d{6})\b/)[1];
  }

  test('full flow: request code, reset, log in with the new password', async () => {
    const { user } = await createAccount('customer');
    sendMailInBackground.mockClear();

    const forgot = await api().post('/api/auth/forgot-password').send({ email: user.email });
    expect(forgot.status).toBe(200);
    const code = lastCode();

    const reset = await api()
      .post('/api/auth/reset-password')
      .send({ email: user.email, otp: code, newPassword: 'Brand3wPass' });
    expect(reset.status).toBe(200);

    // A code works only once.
    const again = await api()
      .post('/api/auth/reset-password')
      .send({ email: user.email, otp: code, newPassword: 'Another1pass' });
    expect(again.status).toBe(400);

    const login = await api()
      .post('/api/auth/login')
      .send({ email: user.email, password: 'Brand3wPass' });
    expect(login.status).toBe(200);
  });

  test('the new password must differ from the current one; the code still works after', async () => {
    const { user } = await createAccount('customer');
    await api().post('/api/auth/forgot-password').send({ email: user.email });
    const code = lastCode();

    const same = await api()
      .post('/api/auth/reset-password')
      .send({ email: user.email, otp: code, newPassword: 'Passw0rd!' });
    expect(same.status).toBe(400);
    expect(same.body.details).toEqual([expect.objectContaining({ field: 'body.newPassword' })]);

    // Same code, different password: works, so no second email is needed.
    const different = await api()
      .post('/api/auth/reset-password')
      .send({ email: user.email, otp: code, newPassword: 'Brand3wPass' });
    expect(different.status).toBe(200);
  });

  test('with a wrong code, the same-password check is not revealed', async () => {
    const { user } = await createAccount('customer');
    await api().post('/api/auth/forgot-password').send({ email: user.email });
    const wrong = lastCode() === '000000' ? '111111' : '000000';

    const res = await api()
      .post('/api/auth/reset-password')
      .send({ email: user.email, otp: wrong, newPassword: 'Passw0rd!' });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('The code is invalid or has expired');
  });

  test('unknown emails get the same response and no email is sent', async () => {
    sendMailInBackground.mockClear();
    const res = await api().post('/api/auth/forgot-password').send({ email: 'ghost@example.com' });
    expect(res.status).toBe(200);
    expect(sendMailInBackground).not.toHaveBeenCalled();
  });

  test('the code is destroyed after too many wrong guesses', async () => {
    const { user } = await createAccount('customer');
    await api().post('/api/auth/forgot-password').send({ email: user.email });
    const code = lastCode();
    const wrong = code === '000000' ? '111111' : '000000';

    for (let i = 0; i < 5; i += 1) {
      await api()
        .post('/api/auth/reset-password')
        .send({ email: user.email, otp: wrong, newPassword: 'Brand3wPass' });
    }
    const correct = await api()
      .post('/api/auth/reset-password')
      .send({ email: user.email, otp: code, newPassword: 'Brand3wPass' });
    expect(correct.status).toBe(400);
  });
});
