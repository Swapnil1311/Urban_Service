const { Service, Category, SubCategory, ServiceType, Booking } = require('../models');
const ApiError = require('../utils/ApiError');
const { sendSuccess } = require('../utils/response');
const { getPagination, buildMeta } = require('../utils/pagination');
const { escapeRegex } = require('../utils/regex');
const { uploadImage, deleteImage } = require('../services/image.service');
const { ROLES, BOOKING_STATUS } = require('../constants');

const POPULATE = [
  { path: 'category', select: 'name' },
  { path: 'subCategory', select: 'name' },
  { path: 'type', select: 'name' },
  { path: 'provider', select: 'name phone' },
];

const SORTS = {
  newest: { createdAt: -1 },
  price_asc: { price: 1 },
  price_desc: { price: -1 },
};

/** GET /api/services : public search with filters and pages. Only active services. */
async function list(req, res) {
  const query = req.valid.query;
  const filter = { isActive: true };

  if (query.q) filter.name = { $regex: escapeRegex(query.q), $options: 'i' };
  if (query.city) filter.city = { $regex: `^${escapeRegex(query.city)}$`, $options: 'i' };
  for (const key of ['category', 'subCategory', 'type', 'provider']) {
    if (query[key]) filter[key] = query[key];
  }
  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    filter.price = {};
    if (query.minPrice !== undefined) filter.price.$gte = query.minPrice;
    if (query.maxPrice !== undefined) filter.price.$lte = query.maxPrice;
  }

  const page = getPagination(query);
  const [items, total] = await Promise.all([
    Service.find(filter)
      .sort(SORTS[query.sort])
      .skip(page.skip)
      .limit(page.limit)
      .populate(POPULATE),
    Service.countDocuments(filter),
  ]);

  sendSuccess(res, { message: 'Services', data: items, meta: buildMeta(page, total) });
}

/** GET /api/services/mine : the logged-in provider's own services, including hidden ones. */
async function listMine(req, res) {
  const filter = { provider: req.user._id };
  const page = getPagination(req.valid.query);
  const [items, total] = await Promise.all([
    Service.find(filter).sort(SORTS.newest).skip(page.skip).limit(page.limit).populate(POPULATE),
    Service.countDocuments(filter),
  ]);
  sendSuccess(res, { message: 'My services', data: items, meta: buildMeta(page, total) });
}

/** GET /api/services/:id */
async function getById(req, res) {
  const service = await Service.findOne({ _id: req.valid.params.id, isActive: true }).populate(
    POPULATE,
  );
  if (!service) throw ApiError.notFound('Service not found');
  sendSuccess(res, { message: 'Service', data: service });
}

/** POST /api/services (multipart, optional "image" file) */
async function create(req, res) {
  const body = req.valid.body;
  await assertCatalogRefs(body);

  const image = req.file ? await uploadImage(req.file.buffer) : undefined;
  try {
    const service = await Service.create({ ...body, image, provider: req.user._id });
    await service.populate(POPULATE);
    sendSuccess(res, { status: 201, message: 'Service created', data: service });
  } catch (error) {
    // Do not leave an orphan image in Cloudinary if saving failed.
    if (image) await deleteImage(image.publicId);
    throw error;
  }
}

/** PATCH /api/services/:id (owner or admin; multipart, optional new "image") */
async function update(req, res) {
  const service = await findOwnedService(req);
  const changes = req.valid.body;

  if (Object.keys(changes).length === 0 && !req.file) {
    throw ApiError.badRequest('Provide at least one field or a new image');
  }

  // Check the combination that will exist after the update.
  if (changes.category || changes.subCategory || changes.type) {
    await assertCatalogRefs({
      category: changes.category || service.category,
      subCategory: changes.subCategory || service.subCategory,
      type: changes.type || service.type,
    });
  }

  const oldPublicId = service.image?.publicId;
  const newImage = req.file ? await uploadImage(req.file.buffer) : null;

  Object.assign(service, changes);
  if (newImage) service.image = newImage;

  try {
    await service.save();
  } catch (error) {
    if (newImage) await deleteImage(newImage.publicId);
    throw error;
  }
  if (newImage) await deleteImage(oldPublicId);

  await service.populate(POPULATE);
  sendSuccess(res, { message: 'Service updated', data: service });
}

/** DELETE /api/services/:id (owner or admin) */
async function remove(req, res) {
  const service = await findOwnedService(req);

  const hasOpenBookings = await Booking.exists({
    service: service._id,
    status: { $in: [BOOKING_STATUS.PENDING, BOOKING_STATUS.BOOKED] },
  });
  if (hasOpenBookings) {
    throw ApiError.conflict(
      'This service has open bookings. Complete or cancel them first, or hide the service instead.',
    );
  }

  await service.deleteOne();
  await deleteImage(service.image?.publicId);
  sendSuccess(res, { message: 'Service deleted', data: { _id: service._id } });
}

/** Loads a service the current user is allowed to change (its provider, or an admin). */
async function findOwnedService(req) {
  const service = await Service.findById(req.valid.params.id);
  const isOwner = service && service.provider.equals(req.user._id);
  if (!service || (!isOwner && req.user.role !== ROLES.ADMIN)) {
    // 404 rather than 403, so other providers' service ids are not confirmed.
    throw ApiError.notFound('Service not found');
  }
  return service;
}

/** The category, sub-category and type must exist, and the sub-category must belong to the category. */
async function assertCatalogRefs({ category, subCategory, type }) {
  const [categoryExists, sub, typeExists] = await Promise.all([
    Category.exists({ _id: category }),
    SubCategory.findById(subCategory).select('category'),
    ServiceType.exists({ _id: type }),
  ]);
  if (!categoryExists) throw ApiError.badRequest('Category does not exist');
  if (!sub) throw ApiError.badRequest('Sub-category does not exist');
  if (!sub.category.equals(category)) {
    throw ApiError.badRequest('Sub-category does not belong to the chosen category');
  }
  if (!typeExists) throw ApiError.badRequest('Service type does not exist');
}

module.exports = { list, listMine, getById, create, update, remove };
