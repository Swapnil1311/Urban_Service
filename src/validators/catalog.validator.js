const { z, objectId, text, notEmpty } = require('./common');

const nameBody = z.object({ name: text(2, 60) });

const createSubCategory = z.object({ name: text(2, 60), category: objectId });
const updateSubCategory = notEmpty(
  z.object({ name: text(2, 60).optional(), category: objectId.optional() }),
);
const listSubCategories = z.object({ category: objectId.optional() });

module.exports = { nameBody, createSubCategory, updateSubCategory, listSubCategories };
