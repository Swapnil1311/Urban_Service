const { BOOKING_STATUS } = require('../constants');
const { z, objectId, paginationQuery } = require('./common');

const createBooking = z.object({ serviceId: objectId });

const listBookings = z.object({
  status: z.enum(Object.values(BOOKING_STATUS)).optional(),
  ...paginationQuery,
});

const payBooking = z.object({ addressId: objectId });

module.exports = { createBooking, listBookings, payBooking };
