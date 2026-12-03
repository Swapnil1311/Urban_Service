const router = require('express').Router();
const controller = require('../controllers/booking.controller');
const schemas = require('../validators/booking.validator');
const { idParam } = require('../validators/common');
const { validate } = require('../middlewares/validate');
const { authenticate, authorize } = require('../middlewares/auth');
const { ROLES } = require('../constants');

router.use(authenticate);

router.post(
  '/',
  authorize(ROLES.CUSTOMER),
  validate({ body: schemas.createBooking }),
  controller.create,
);
router.get('/', validate({ query: schemas.listBookings }), controller.list);
router.get('/stats', controller.stats); // before "/:id"
router.get('/:id', validate({ params: idParam }), controller.getById);

router.post(
  '/:id/pay',
  authorize(ROLES.CUSTOMER),
  validate({ params: idParam, body: schemas.payBooking }),
  controller.pay,
);
router.post(
  '/:id/complete',
  authorize(ROLES.PROVIDER),
  validate({ params: idParam }),
  controller.complete,
);
router.post(
  '/:id/cancel',
  authorize(ROLES.CUSTOMER, ROLES.PROVIDER),
  validate({ params: idParam }),
  controller.cancel,
);

module.exports = router;
