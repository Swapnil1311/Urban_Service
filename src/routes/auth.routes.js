const router = require('express').Router();
const controller = require('../controllers/auth.controller');
const schemas = require('../validators/auth.validator');
const { validate } = require('../middlewares/validate');
const { authenticate } = require('../middlewares/auth');
const { authLimiter } = require('../middlewares/rateLimit');

router.post('/register', authLimiter, validate({ body: schemas.register }), controller.register);
router.post('/login', authLimiter, validate({ body: schemas.login }), controller.login);
router.post(
  '/forgot-password',
  authLimiter,
  validate({ body: schemas.forgotPassword }),
  controller.forgotPassword,
);
router.post(
  '/reset-password',
  authLimiter,
  validate({ body: schemas.resetPassword }),
  controller.resetPassword,
);

router.get('/me', authenticate, controller.getMe);
router.patch('/me', authenticate, validate({ body: schemas.updateProfile }), controller.updateMe);
router.patch(
  '/me/password',
  authenticate,
  validate({ body: schemas.changePassword }),
  controller.changePassword,
);

module.exports = router;
