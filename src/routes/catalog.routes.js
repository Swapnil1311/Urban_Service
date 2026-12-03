const express = require('express');
const { categories, subCategories, types } = require('../controllers/catalog.controller');
const schemas = require('../validators/catalog.validator');
const { idParam } = require('../validators/common');
const { validate } = require('../middlewares/validate');
const { authenticate, authorize } = require('../middlewares/auth');
const { ROLES } = require('../constants');

const adminOnly = [authenticate, authorize(ROLES.ADMIN)];
const byId = validate({ params: idParam });

/** Anyone can read the catalog; only admins can change it. */
function catalogRouter(controller, { createSchema, updateSchema, listQuery }) {
  const router = express.Router();
  router.get('/', listQuery ? validate({ query: listQuery }) : [], controller.list);
  router.get('/:id', byId, controller.getById);
  router.post('/', adminOnly, validate({ body: createSchema }), controller.create);
  router.patch('/:id', adminOnly, byId, validate({ body: updateSchema }), controller.update);
  router.delete('/:id', adminOnly, byId, controller.remove);
  return router;
}

module.exports = {
  categoryRoutes: catalogRouter(categories, {
    createSchema: schemas.nameBody,
    updateSchema: schemas.nameBody,
  }),
  subCategoryRoutes: catalogRouter(subCategories, {
    createSchema: schemas.createSubCategory,
    updateSchema: schemas.updateSubCategory,
    listQuery: schemas.listSubCategories,
  }),
  typeRoutes: catalogRouter(types, {
    createSchema: schemas.nameBody,
    updateSchema: schemas.nameBody,
  }),
};
