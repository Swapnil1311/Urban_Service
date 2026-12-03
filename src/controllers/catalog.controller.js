const { Category, SubCategory, ServiceType, Service } = require('../models');
const ApiError = require('../utils/ApiError');
const { sendSuccess } = require('../utils/response');

/**
 * Categories and service types are simple "name only" lists with identical
 * CRUD. This factory writes those five handlers once instead of twice.
 * `inUse(id)` stops deleting something other records still point to.
 */
function nameCrud(Model, label, inUse) {
  return {
    async list(_req, res) {
      const items = await Model.find().sort({ name: 1 });
      sendSuccess(res, { message: `${label} list`, data: items });
    },

    async getById(req, res) {
      const item = await Model.findById(req.valid.params.id);
      if (!item) throw ApiError.notFound(`${label} not found`);
      sendSuccess(res, { message: label, data: item });
    },

    async create(req, res) {
      const item = await Model.create(req.valid.body);
      sendSuccess(res, { status: 201, message: `${label} created`, data: item });
    },

    async update(req, res) {
      const item = await Model.findByIdAndUpdate(req.valid.params.id, req.valid.body, {
        new: true,
        runValidators: true,
      });
      if (!item) throw ApiError.notFound(`${label} not found`);
      sendSuccess(res, { message: `${label} updated`, data: item });
    },

    async remove(req, res) {
      const { id } = req.valid.params;
      if (await inUse(id)) {
        throw ApiError.conflict(`This ${label.toLowerCase()} is still used and cannot be deleted`);
      }
      const item = await Model.findByIdAndDelete(id);
      if (!item) throw ApiError.notFound(`${label} not found`);
      sendSuccess(res, { message: `${label} deleted`, data: item });
    },
  };
}

const categories = nameCrud(Category, 'Category', async (id) =>
  Boolean((await SubCategory.exists({ category: id })) || (await Service.exists({ category: id }))),
);

const types = nameCrud(ServiceType, 'Service type', async (id) =>
  Boolean(await Service.exists({ type: id })),
);

/** Sub-categories also carry a parent category, so they get their own handlers. */
const subCategories = {
  ...nameCrud(SubCategory, 'Sub-category', async (id) =>
    Boolean(await Service.exists({ subCategory: id })),
  ),

  async list(req, res) {
    const filter = req.valid.query.category ? { category: req.valid.query.category } : {};
    const items = await SubCategory.find(filter).populate('category', 'name').sort({ name: 1 });
    sendSuccess(res, { message: 'Sub-category list', data: items });
  },

  async create(req, res) {
    await assertCategoryExists(req.valid.body.category);
    const item = await SubCategory.create(req.valid.body);
    sendSuccess(res, { status: 201, message: 'Sub-category created', data: item });
  },

  async update(req, res) {
    if (req.valid.body.category) await assertCategoryExists(req.valid.body.category);
    const item = await SubCategory.findByIdAndUpdate(req.valid.params.id, req.valid.body, {
      new: true,
      runValidators: true,
    });
    if (!item) throw ApiError.notFound('Sub-category not found');
    sendSuccess(res, { message: 'Sub-category updated', data: item });
  },
};

async function assertCategoryExists(id) {
  if (!(await Category.exists({ _id: id }))) throw ApiError.badRequest('Category does not exist');
}

module.exports = { categories, subCategories, types };
