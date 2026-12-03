const { useTestDatabase } = require('../setup/db');
const { api, createAccount, createCatalog, serviceBody } = require('../helpers');

useTestDatabase();

describe('catalog (categories, sub-categories, types)', () => {
  test('anyone can read, only admins can write', async () => {
    const customer = await createAccount('customer');
    const admin = await createAccount('admin');

    const denied = await api()
      .post('/api/categories')
      .set(customer.auth)
      .send({ name: 'Painting' });
    expect(denied.status).toBe(403);

    const created = await api().post('/api/categories').set(admin.auth).send({ name: 'Painting' });
    expect(created.status).toBe(201);

    const list = await api().get('/api/categories');
    expect(list.body.data.map((c) => c.name)).toContain('Painting');
  });

  test('duplicate names give 409', async () => {
    const admin = await createAccount('admin');
    await api().post('/api/types').set(admin.auth).send({ name: 'Online' });
    const dup = await api().post('/api/types').set(admin.auth).send({ name: 'Online' });
    expect(dup.status).toBe(409);
  });

  test('sub-categories need an existing category and can be filtered by it', async () => {
    const admin = await createAccount('admin');
    const missing = await api()
      .post('/api/subcategories')
      .set(admin.auth)
      .send({ name: 'Wiring', category: '65ccb8aa9a50ad86fbda41ae' });
    expect(missing.status).toBe(400);

    const { category } = await createCatalog();
    const res = await api().get(`/api/subcategories?category=${category._id}`);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].category.name).toBe(category.name);
  });

  test('a category in use cannot be deleted', async () => {
    const admin = await createAccount('admin');
    const { category } = await createCatalog();
    const res = await api().delete(`/api/categories/${category._id}`).set(admin.auth);
    expect(res.status).toBe(409);
  });

  test('an unused type can be deleted', async () => {
    const admin = await createAccount('admin');
    const created = await api().post('/api/types').set(admin.auth).send({ name: 'At Shop' });
    const res = await api().delete(`/api/types/${created.body.data._id}`).set(admin.auth);
    expect(res.status).toBe(200);
  });
});

describe('admin user management', () => {
  test('only admins can list users, and hashes are never returned', async () => {
    const customer = await createAccount('customer');
    const admin = await createAccount('admin');
    expect((await api().get('/api/users').set(customer.auth)).status).toBe(403);

    const res = await api().get('/api/users?role=customer').set(admin.auth);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].password).toBeUndefined();
    expect(res.body.meta).toMatchObject({ page: 1, total: 1 });
  });

  test('deactivating a provider locks them out immediately', async () => {
    const admin = await createAccount('admin');
    const provider = await createAccount('provider');
    const catalog = await createCatalog();

    const off = await api()
      .patch(`/api/users/${provider.user._id}/status`)
      .set(admin.auth)
      .send({ isActive: false });
    expect(off.status).toBe(200);

    const attempt = await api().post('/api/services').set(provider.auth).send(serviceBody(catalog));
    expect(attempt.status).toBe(401);
  });

  test('admins cannot deactivate themselves', async () => {
    const admin = await createAccount('admin');
    const res = await api()
      .patch(`/api/users/${admin.user._id}/status`)
      .set(admin.auth)
      .send({ isActive: false });
    expect(res.status).toBe(400);
  });
});
