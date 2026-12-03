const { z, text, notEmpty } = require('./common');

const fields = {
  label: z.string().trim().max(40).optional(),
  street: text(3, 200),
  city: text(2, 80),
  state: text(2, 80),
  postalCode: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9 -]{3,12}$/, 'Postal code looks invalid'),
};

const createAddress = z.object(fields);
const updateAddress = notEmpty(z.object(fields).partial());

module.exports = { createAddress, updateAddress };
