const mongoose = require('mongoose');
const { BOOKING_STATUS, PAYMENT_STATUS } = require('../constants');

const { ObjectId } = mongoose.Schema.Types;

/**
 * A copy of the address at the moment of payment. Copying (instead of
 * referencing) means editing or deleting an address later never changes
 * where a past job was done. Same idea as an order on any shop site.
 */
const addressSnapshotSchema = new mongoose.Schema(
  {
    label: String,
    street: String,
    city: String,
    state: String,
    postalCode: String,
  },
  { _id: false },
);

const bookingSchema = new mongoose.Schema(
  {
    service: { type: ObjectId, ref: 'Service', required: true },
    // Snapshots keep the booking readable even if the service is edited or deleted.
    serviceName: { type: String, required: true },
    amount: { type: Number, required: true, min: 0 },
    customer: { type: ObjectId, ref: 'User', required: true, index: true },
    provider: { type: ObjectId, ref: 'User', required: true, index: true },
    status: {
      type: String,
      enum: Object.values(BOOKING_STATUS),
      default: BOOKING_STATUS.PENDING,
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: Object.values(PAYMENT_STATUS),
      default: PAYMENT_STATUS.UNPAID,
    },
    address: { type: addressSnapshotSchema, default: null },
    paidAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
    cancelledBy: { type: ObjectId, ref: 'User', default: null },
  },
  { timestamps: true, versionKey: false },
);

module.exports = mongoose.model('Booking', bookingSchema);
