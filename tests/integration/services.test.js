const { useTestDatabase } = require('../setup/db');
const { api, createAccount, createCatalog, serviceBody } = require('../helpers');
const { SubCategory, Category } = require('../../src/models');

useTestDatabase();

async function createService(provider, catalog, overrides) {
  const res = await api()
    .post('/api/services')
    .set(provider.auth)
    .send(serviceBody(catalog, overrides));
  expect(res.status).toBe(201);
  return res.body.data;
}

describe('creating services', () => {
  test('a provider creates a service; the provider comes from the token', async () => {
    const provider = await createAccount('provider');
    const someoneElse = await createAccount('provider');
    const catalog = await createCatalog();

    const service = await createService(provider, catalog, {
      provider: String(someoneElse.user._id),
    });
    expect(service.provider._id).toBe(String(provider.user._id));
    expect(service.category.name).toBe(catalog.category.name);
    expect(service.price).toBe(499);
  });

  test('customers cannot create services', async () => {
    const customer = await createAccount('customer');
    const catalog = await createCatalog();
    const res = await api().post('/api/services').set(customer.auth).send(serviceBody(catalog));
    expect(res.status).toBe(403);
  });

  test('a sub-category from another category is rejected', async () => {
    const provider = await createAccount('provider');
    const catalog = await createCatalog();
    const otherCategory = await Category.create({ name: 'Electrical' });
    const wiring = await SubCategory.create({ name: 'Wiring', category: otherCategory._id });

    const res = await api()
      .post('/api/services')
      .set(provider.auth)
      .send(serviceBody(catalog, { subCategory: String(wiring._id) }));
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/does not belong/);
  });

  test('works as a multipart form; images give 503 when Cloudinary is not configured', async () => {
    const provider = await createAccount('provider');
    const catalog = await createCatalog();
    const fields = serviceBody(catalog);

    let req = api().post('/api/services').set(provider.auth);
    for (const [key, value] of Object.entries(fields)) req = req.field(key, String(value));
    const res = await req.attach('image', Buffer.from('fake image bytes'), {
      filename: 'pic.png',
      contentType: 'image/png',
    });
    expect(res.status).toBe(503);
  });

  test('non-image uploads are rejected', async () => {
    const provider = await createAccount('provider');
    const res = await api()
      .post('/api/services')
      .set(provider.auth)
      .attach('image', Buffer.from('MZ...'), {
        filename: 'virus.exe',
        contentType: 'application/octet-stream',
      });
    expect(res.status).toBe(400);
  });
});

describe('searching services', () => {
  test('filters, search, sorting and pagination', async () => {
    const provider = await createAccount('provider');
    const catalog = await createCatalog();
    await createService(provider, catalog, { name: 'Sink repair', price: 300 });
    await createService(provider, catalog, { name: 'Tap fitting', price: 150 });
    await createService(provider, catalog, {
      name: 'Sink installation',
      price: 900,
      city: 'Surat',
    });

    const search = await api().get('/api/services?q=sink&sort=price_asc');
    expect(search.body.data.map((s) => s.name)).toEqual(['Sink repair', 'Sink installation']);

    const byCity = await api().get('/api/services?city=surat');
    expect(byCity.body.data).toHaveLength(1);

    const byPrice = await api().get('/api/services?minPrice=200&maxPrice=500');
    expect(byPrice.body.data.map((s) => s.name)).toEqual(['Sink repair']);

    const paged = await api().get('/api/services?limit=2&page=2');
    expect(paged.body.data).toHaveLength(1);
    expect(paged.body.meta).toEqual({ page: 2, limit: 2, total: 3, totalPages: 2 });
  });

  test('regex characters in search are treated as plain text', async () => {
    const res = await api().get(`/api/services?q=${encodeURIComponent('.*')}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(0);
  });

  test('hidden services disappear from search but stay in "mine"', async () => {
    const provider = await createAccount('provider');
    const catalog = await createCatalog();
    const service = await createService(provider, catalog);

    await api().patch(`/api/services/${service._id}`).set(provider.auth).send({ isActive: false });

    expect((await api().get('/api/services')).body.data).toHaveLength(0);
    expect((await api().get(`/api/services/${service._id}`)).status).toBe(404);
    const mine = await api().get('/api/services/mine').set(provider.auth);
    expect(mine.body.data).toHaveLength(1);
  });
});

describe('changing services', () => {
  test('only the owner (or an admin) can update or delete', async () => {
    const owner = await createAccount('provider');
    const other = await createAccount('provider');
    const admin = await createAccount('admin');
    const catalog = await createCatalog();
    const service = await createService(owner, catalog);

    const stranger = await api()
      .patch(`/api/services/${service._id}`)
      .set(other.auth)
      .send({ price: 1 });
    expect(stranger.status).toBe(404);

    const ownerUpdate = await api()
      .patch(`/api/services/${service._id}`)
      .set(owner.auth)
      .send({ price: 650 });
    expect(ownerUpdate.body.data.price).toBe(650);

    const adminDelete = await api().delete(`/api/services/${service._id}`).set(admin.auth);
    expect(adminDelete.status).toBe(200);
  });

  test('an empty update is rejected', async () => {
    const owner = await createAccount('provider');
    const service = await createService(owner, await createCatalog());
    const res = await api().patch(`/api/services/${service._id}`).set(owner.auth).send({});
    expect(res.status).toBe(400);
  });

  test('a service with open bookings cannot be deleted', async () => {
    const owner = await createAccount('provider');
    const customer = await createAccount('customer');
    const service = await createService(owner, await createCatalog());
    await api().post('/api/bookings').set(customer.auth).send({ serviceId: service._id });

    const res = await api().delete(`/api/services/${service._id}`).set(owner.auth);
    expect(res.status).toBe(409);
  });
});
