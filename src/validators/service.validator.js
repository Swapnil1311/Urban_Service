const { z, objectId, paginationQuery, text } = require('./common');

// Multipart forms send every field as text, so numbers are coerced.
const price = z.coerce
  .number({ message: 'Price must be a number' })
  .min(1, 'Price must be at least 1')
  .max(1_000_000);

const fields = {
  name: text(2, 120),
  description: z.string().trim().max(2000).optional(),
  category: objectId,
  subCategory: objectId,
  type: objectId,
  price,
  area: z.string().trim().max(120).optional(),
  city: text(2, 80),
  state: text(2, 80),
};

const createService = z.object(fields);

// Every field optional; an image-only update is allowed (checked in the controller).
const updateService = z
  .object(fields)
  .partial()
  // `isActive: false` hides a service from search without deleting it.
  // Multipart sends "true"/"false" as text, JSON sends real booleans: accept both.
  .extend({
    isActive: z
      .union([z.boolean(), z.enum(['true', 'false']).transform((v) => v === 'true')])
      .optional(),
  });

const listServices = z
  .object({
    q: z.string().trim().max(100).optional(),
    category: objectId.optional(),
    subCategory: objectId.optional(),
    type: objectId.optional(),
    provider: objectId.optional(),
    city: z.string().trim().max(80).optional(),
    minPrice: z.coerce.number().min(0).optional(),
    maxPrice: z.coerce.number().min(0).optional(),
    sort: z.enum(['newest', 'price_asc', 'price_desc']).default('newest'),
    ...paginationQuery,
  })
  .refine((q) => q.minPrice === undefined || q.maxPrice === undefined || q.minPrice <= q.maxPrice, {
    message: 'minPrice cannot be greater than maxPrice',
    path: ['minPrice'],
  });

const listMyServices = z.object({ ...paginationQuery });

module.exports = { createService, updateService, listServices, listMyServices };
