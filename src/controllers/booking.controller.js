const { Booking, Service, Address } = require('../models');
const ApiError = require('../utils/ApiError');
const { sendSuccess } = require('../utils/response');
const { getPagination, buildMeta } = require('../utils/pagination');
const { ROLES, BOOKING_STATUS, PAYMENT_STATUS } = require('../constants');

/*
 * Booking life cycle (enforced here, not trusted from the browser):
 *
 *   pending ──pay──▶ booked ──complete──▶ completed
 *      │               │
 *      └────cancel─────┴──▶ cancelled   (refunded if it was paid)
 *
 * The old API let any caller set any status on any booking with
 * PUT /bookings/booking/updatestatus/:id.
 */

const POPULATE = [
  { path: 'service', select: 'name price image city' },
  { path: 'customer', select: 'name email phone' },
  { path: 'provider', select: 'name email phone' },
];

/** Bookings the current user may see: their own, or all of them for an admin. */
function scopeFor(user) {
  if (user.role === ROLES.CUSTOMER) return { customer: user._id };
  if (user.role === ROLES.PROVIDER) return { provider: user._id };
  return {};
}

/** POST /api/bookings (customer) */
async function create(req, res) {
  const service = await Service.findOne({ _id: req.valid.body.serviceId, isActive: true });
  if (!service) throw ApiError.notFound('Service not found');

  // Clicking "Book" twice should not create two unpaid bookings.
  const existing = await Booking.findOne({
    service: service._id,
    customer: req.user._id,
    status: BOOKING_STATUS.PENDING,
  }).populate(POPULATE);
  if (existing) {
    return sendSuccess(res, {
      message: 'You already have a pending booking for this service',
      data: existing,
    });
  }

  const booking = await Booking.create({
    service: service._id,
    serviceName: service.name,
    amount: service.price, // price comes from the database, never from the request
    customer: req.user._id,
    provider: service.provider,
  });
  await booking.populate(POPULATE);
  return sendSuccess(res, { status: 201, message: 'Booking created', data: booking });
}

/** GET /api/bookings?status=&page=&limit= */
async function list(req, res) {
  const { status } = req.valid.query;
  const filter = { ...scopeFor(req.user), ...(status && { status }) };
  const page = getPagination(req.valid.query);

  const [items, total] = await Promise.all([
    Booking.find(filter)
      .sort({ createdAt: -1 })
      .skip(page.skip)
      .limit(page.limit)
      .populate(POPULATE),
    Booking.countDocuments(filter),
  ]);
  sendSuccess(res, { message: 'Bookings', data: items, meta: buildMeta(page, total) });
}

/** GET /api/bookings/stats : numbers for the dashboards. */
async function stats(req, res) {
  const match = scopeFor(req.user);

  const [byStatus, byService] = await Promise.all([
    Booking.aggregate([
      { $match: match },
      { $group: { _id: '$status', count: { $sum: 1 }, amount: { $sum: '$amount' } } },
    ]),
    Booking.aggregate([
      { $match: { ...match, status: { $ne: BOOKING_STATUS.CANCELLED } } },
      { $group: { _id: '$serviceName', count: { $sum: 1 }, amount: { $sum: '$amount' } } },
      { $sort: { count: -1 } },
      { $limit: 10 },
    ]),
  ]);

  const counts = Object.fromEntries(Object.values(BOOKING_STATUS).map((s) => [s, 0]));
  let paidTotal = 0;
  for (const row of byStatus) {
    counts[row._id] = row.count;
    if (row._id === BOOKING_STATUS.BOOKED || row._id === BOOKING_STATUS.COMPLETED) {
      paidTotal += row.amount;
    }
  }

  sendSuccess(res, {
    message: 'Booking statistics',
    data: {
      total: Object.values(counts).reduce((a, b) => a + b, 0),
      byStatus: counts,
      // For a provider this is earnings; for a customer, money spent.
      paidTotal,
      topServices: byService.map((row) => ({
        serviceName: row._id,
        count: row.count,
        amount: row.amount,
      })),
    },
  });
}

/** GET /api/bookings/:id (a participant or an admin) */
async function getById(req, res) {
  const booking = await Booking.findOne({
    _id: req.valid.params.id,
    ...scopeFor(req.user),
  }).populate(POPULATE);
  if (!booking) throw ApiError.notFound('Booking not found');
  sendSuccess(res, { message: 'Booking', data: booking });
}

/**
 * POST /api/bookings/:id/pay (customer) { addressId }
 *
 * MOCK PAYMENT: no money moves and no card details are accepted. A real
 * payment gateway (Razorpay, Stripe) would confirm the payment first and then
 * call the same update below.
 */
async function pay(req, res) {
  const { id } = req.valid.params;
  const address = await Address.findOne({ _id: req.valid.body.addressId, user: req.user._id });
  if (!address) throw ApiError.notFound('Address not found');

  // The status condition inside the update makes this safe against double clicks:
  // only one request can move the booking out of "pending".
  const booking = await Booking.findOneAndUpdate(
    { _id: id, customer: req.user._id, status: BOOKING_STATUS.PENDING },
    {
      status: BOOKING_STATUS.BOOKED,
      paymentStatus: PAYMENT_STATUS.PAID,
      paidAt: new Date(),
      address: {
        label: address.label,
        street: address.street,
        city: address.city,
        state: address.state,
        postalCode: address.postalCode,
      },
    },
    { new: true },
  ).populate(POPULATE);

  if (!booking) await explainFailedTransition(id, { customer: req.user._id }, 'paid');
  sendSuccess(res, { message: 'Payment received. Your booking is confirmed.', data: booking });
}

/** POST /api/bookings/:id/complete (the booking's provider) */
async function complete(req, res) {
  const { id } = req.valid.params;
  const booking = await Booking.findOneAndUpdate(
    { _id: id, provider: req.user._id, status: BOOKING_STATUS.BOOKED },
    { status: BOOKING_STATUS.COMPLETED, completedAt: new Date() },
    { new: true },
  ).populate(POPULATE);

  if (!booking) await explainFailedTransition(id, { provider: req.user._id }, 'completed');
  sendSuccess(res, { message: 'Booking marked as completed', data: booking });
}

/** POST /api/bookings/:id/cancel (the customer or the provider of the booking) */
async function cancel(req, res) {
  const { id } = req.valid.params;
  const participant = scopeFor(req.user);
  const current = await Booking.findOne({ _id: id, ...participant });
  if (!current) throw ApiError.notFound('Booking not found');

  const cancellable = [BOOKING_STATUS.PENDING, BOOKING_STATUS.BOOKED];
  if (!cancellable.includes(current.status)) {
    throw ApiError.conflict(`A ${current.status} booking cannot be cancelled`);
  }

  const booking = await Booking.findOneAndUpdate(
    { _id: id, ...participant, status: current.status },
    {
      status: BOOKING_STATUS.CANCELLED,
      cancelledAt: new Date(),
      cancelledBy: req.user._id,
      // Mock refund: a real gateway would issue the refund here.
      ...(current.paymentStatus === PAYMENT_STATUS.PAID && {
        paymentStatus: PAYMENT_STATUS.REFUNDED,
      }),
    },
    { new: true },
  ).populate(POPULATE);

  if (!booking) throw ApiError.conflict('The booking changed while cancelling. Please try again.');
  sendSuccess(res, { message: 'Booking cancelled', data: booking });
}

/** After a conditional update matched nothing: was it missing, or in the wrong state? */
async function explainFailedTransition(id, ownerFilter, target) {
  const booking = await Booking.findOne({ _id: id, ...ownerFilter }).select('status');
  if (!booking) throw ApiError.notFound('Booking not found');
  throw ApiError.conflict(`A ${booking.status} booking cannot be ${target}`);
}

module.exports = { create, list, stats, getById, pay, complete, cancel };
