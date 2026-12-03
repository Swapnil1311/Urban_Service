const router = require('express').Router();
const controller = require('../controllers/user.controller');
const schemas = require('../validators/user.validator');
const { idParam } = require('../validators/common');
const { validate } = require('../middlewares/validate');
const { authenticate, authorize } = require('../middlewares/auth');
const { ROLES } = require('../constants');

router.use(authenticate, authorize(ROLES.ADMIN));

router.get('/', validate({ query: schemas.listUsers }), controller.list);
router.get('/:id', validate({ params: idParam }), controller.getById);
router.patch(
  '/:id/status',
  validate({ params: idParam, body: schemas.setStatus }),
  controller.setStatus,
);

module.exports = router;
