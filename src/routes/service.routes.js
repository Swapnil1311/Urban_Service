const router = require('express').Router();
const controller = require('../controllers/service.controller');
const schemas = require('../validators/service.validator');
const { idParam } = require('../validators/common');
const { validate } = require('../middlewares/validate');
const { authenticate, authorize } = require('../middlewares/auth');
const { uploadServiceImage } = require('../middlewares/upload');
const { ROLES } = require('../constants');

// Public
router.get('/', validate({ query: schemas.listServices }), controller.list);

// Provider only. "/mine" must be declared before "/:id".
router.get(
  '/mine',
  authenticate,
  authorize(ROLES.PROVIDER),
  validate({ query: schemas.listMyServices }),
  controller.listMine,
);

router.get('/:id', validate({ params: idParam }), controller.getById);

// multer runs first so the text fields of the multipart form exist on req.body.
router.post(
  '/',
  authenticate,
  authorize(ROLES.PROVIDER),
  uploadServiceImage,
  validate({ body: schemas.createService }),
  controller.create,
);

router.patch(
  '/:id',
  authenticate,
  authorize(ROLES.PROVIDER, ROLES.ADMIN),
  validate({ params: idParam }),
  uploadServiceImage,
  validate({ body: schemas.updateService }),
  controller.update,
);

router.delete(
  '/:id',
  authenticate,
  authorize(ROLES.PROVIDER, ROLES.ADMIN),
  validate({ params: idParam }),
  controller.remove,
);

module.exports = router;
