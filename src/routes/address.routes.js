const router = require('express').Router();
const controller = require('../controllers/address.controller');
const schemas = require('../validators/address.validator');
const { idParam } = require('../validators/common');
const { validate } = require('../middlewares/validate');
const { authenticate } = require('../middlewares/auth');

// Every address route needs a logged-in account.
router.use(authenticate);

router.get('/', controller.list);
router.post('/', validate({ body: schemas.createAddress }), controller.create);
router.get('/:id', validate({ params: idParam }), controller.getById);
router.patch('/:id', validate({ params: idParam, body: schemas.updateAddress }), controller.update);
router.delete('/:id', validate({ params: idParam }), controller.remove);

module.exports = router;
