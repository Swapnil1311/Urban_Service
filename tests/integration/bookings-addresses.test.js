const { useTestDatabase } = require('../setup/db');
const { api, createAccount, createCatalog, serviceBody } = require('../helpers');

useTestDatabase();

const homeAddress = {
  label: 'Home',
  street: '12 MG Road',
  city: 'Ahmedabad',
  state: 'Gujarat',
  postalCode: '380009',
};

async function setup() {
  const provider = await createAccount('provider');
  const customer = await createAccount('customer');
  const catalog = await createCatalog();
  const service = (
    await api()
      .post('/api/services')
      .set(provider.auth)
      .send(serviceBody(catalog, { price: 499 }))
  ).body.data;
  const address = (await api().post('/api/addresses').set(customer.auth).send(homeAddress)).body
    .data;
  return { provider, customer, service, address };
}

describe('addresses', () => {
  test('people only see and change their own', async () => {
    const alice = await createAccount('customer');
    const bob = await createAccount('customer');
    const created = await api().post('/api/addresses').set(alice.auth).send(homeAddress);
    expect(created.status).toBe(201);
    const id = created.body.data._id;

    expect((await api().get('/api/addresses').set(bob.auth)).body.data).toHaveLength(0);
    expect((await api().get(`/api/addresses/${id}`).set(bob.auth)).status).toBe(404);
    expect((await api().delete(`/api/addresses/${id}`).set(bob.auth)).status).toBe(404);

    const updated = await api()
      .patch(`/api/addresses/${id}`)
      .set(alice.auth)
      .send({ city: 'Surat' });
    expect(updated.body.data.city).toBe('Surat');
    expect((await api().delete(`/api/addresses/${id}`).set(alice.auth)).status).toBe(200);
  });
});

describe('booking life cycle', () => {
  test('book → pay → complete, with the price taken from the service', async () => {
    const { provider, customer, service, address } = await setup();

    const booked = await api()
      .post('/api/bookings')
      .set(customer.auth)
      .send({ serviceId: service._id, amount: 1, status: 'completed' });
    expect(booked.status).toBe(201);
    expect(booked.body.data).toMatchObject({
      amount: 499,
      status: 'pending',
      paymentStatus: 'unpaid',
    });
    const id = booked.body.data._id;

    // Booking again returns the same pending booking.
    const again = await api()
      .post('/api/bookings')
      .set(customer.auth)
      .send({ serviceId: service._id });
    expect(again.status).toBe(200);
    expect(again.body.data._id).toBe(id);

    // Provider cannot complete before payment.
    const early = await api().post(`/api/bookings/${id}/complete`).set(provider.auth);
    expect(early.status).toBe(409);

    const paid = await api()
      .post(`/api/bookings/${id}/pay`)
      .set(customer.auth)
      .send({ addressId: address._id });
    expect(paid.status).toBe(200);
    expect(paid.body.data).toMatchObject({ status: 'booked', paymentStatus: 'paid' });
    expect(paid.body.data.address).toMatchObject({ street: '12 MG Road', city: 'Ahmedabad' });

    const twice = await api()
      .post(`/api/bookings/${id}/pay`)
      .set(customer.auth)
      .send({ addressId: address._id });
    expect(twice.status).toBe(409);

    // Deleting the address later does not change the booking.
    await api().delete(`/api/addresses/${address._id}`).set(customer.auth);

    const done = await api().post(`/api/bookings/${id}/complete`).set(provider.auth);
    expect(done.status).toBe(200);
    expect(done.body.data.status).toBe('completed');
    expect(done.body.data.address.street).toBe('12 MG Road');

    const cancelDone = await api().post(`/api/bookings/${id}/cancel`).set(customer.auth);
    expect(cancelDone.status).toBe(409);
  });

  test('cancelling a paid booking marks it refunded', async () => {
    const { provider, customer, service, address } = await setup();
    const id = (
      await api().post('/api/bookings').set(customer.auth).send({ serviceId: service._id })
    ).body.data._id;
    await api().post(`/api/bookings/${id}/pay`).set(customer.auth).send({ addressId: address._id });

    const res = await api().post(`/api/bookings/${id}/cancel`).set(provider.auth);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ status: 'cancelled', paymentStatus: 'refunded' });
    expect(res.body.data.cancelledBy).toBe(String(provider.user._id));
  });

  test('roles and ownership are enforced', async () => {
    const { provider, customer, service } = await setup();
    const stranger = await createAccount('customer');
    const otherProvider = await createAccount('provider');

    expect(
      (await api().post('/api/bookings').set(provider.auth).send({ serviceId: service._id }))
        .status,
    ).toBe(403);

    const id = (
      await api().post('/api/bookings').set(customer.auth).send({ serviceId: service._id })
    ).body.data._id;

    // Someone else's address cannot be used, and others cannot see or pay the booking.
    const strangerAddress = (
      await api().post('/api/addresses').set(stranger.auth).send(homeAddress)
    ).body.data;
    const wrongAddress = await api()
      .post(`/api/bookings/${id}/pay`)
      .set(customer.auth)
      .send({ addressId: strangerAddress._id });
    expect(wrongAddress.status).toBe(404);

    expect((await api().get(`/api/bookings/${id}`).set(stranger.auth)).status).toBe(404);
    expect((await api().get(`/api/bookings/${id}`).set(otherProvider.auth)).status).toBe(404);
    expect(
      (
        await api()
          .post(`/api/bookings/${id}/pay`)
          .set(stranger.auth)
          .send({ addressId: strangerAddress._id })
      ).status,
    ).toBe(404);
    expect((await api().post(`/api/bookings/${id}/cancel`).set(otherProvider.auth)).status).toBe(
      404,
    );

    // The real participants can see it.
    expect((await api().get(`/api/bookings/${id}`).set(provider.auth)).status).toBe(200);
    expect((await api().get('/api/bookings').set(customer.auth)).body.data).toHaveLength(1);
    expect((await api().get('/api/bookings').set(stranger.auth)).body.data).toHaveLength(0);
  });

  test('a hidden service cannot be booked', async () => {
    const { provider, customer, service } = await setup();
    await api().patch(`/api/services/${service._id}`).set(provider.auth).send({ isActive: false });
    const res = await api()
      .post('/api/bookings')
      .set(customer.auth)
      .send({ serviceId: service._id });
    expect(res.status).toBe(404);
  });

  test('stats for the dashboards', async () => {
    const { provider, customer, service, address } = await setup();
    const first = (
      await api().post('/api/bookings').set(customer.auth).send({ serviceId: service._id })
    ).body.data._id;
    await api()
      .post(`/api/bookings/${first}/pay`)
      .set(customer.auth)
      .send({ addressId: address._id });
    await api().post(`/api/bookings/${first}/complete`).set(provider.auth);
    await api().post('/api/bookings').set(customer.auth).send({ serviceId: service._id }); // pending

    const res = await api().get('/api/bookings/stats').set(provider.auth);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      total: 2,
      byStatus: { pending: 1, booked: 0, completed: 1, cancelled: 0 },
      paidTotal: 499,
    });
    expect(res.body.data.topServices[0]).toMatchObject({
      serviceName: 'Kitchen sink repair',
      count: 2,
    });

    const filtered = await api().get('/api/bookings?status=completed').set(customer.auth);
    expect(filtered.body.data).toHaveLength(1);
  });
});
