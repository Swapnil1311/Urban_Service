const { z } = require('zod');

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Must be a valid id');

const idParam = z.object({ id: objectId });

const paginationQuery = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Must be a valid email address').max(254));

// bcrypt only uses the first 72 bytes, so longer passwords are rejected.
const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/\d/, 'Password must contain a number');

// Accepts "9876543210", "+919876543210" (and a number, for older clients).
const phone = z.coerce
  .string()
  .trim()
  .regex(/^\+?\d{10,15}$/, 'Phone must be 10 to 15 digits, optionally starting with +');

const text = (min, max) => z.string().trim().min(min).max(max);

/** Rejects an update request with nothing in it. */
const notEmpty = (schema) =>
  schema.refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one field to update',
  });

module.exports = { z, objectId, idParam, paginationQuery, email, password, phone, text, notEmpty };
