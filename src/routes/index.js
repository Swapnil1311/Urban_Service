const router = require('express').Router();
const mongoose = require('mongoose');
const { categoryRoutes, subCategoryRoutes, typeRoutes } = require('./catalog.routes');

/** GET /api/health : quick check that the API and database are up. */
router.get('/health', (_req, res) => {
  const dbStates = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  res.json({
    success: true,
    message: 'OK',
    data: {
      uptimeSeconds: Math.round(process.uptime()),
      database: dbStates[mongoose.connection.readyState],
    },
  });
});

router.use('/auth', require('./auth.routes'));
router.use('/users', require('./user.routes'));
router.use('/categories', categoryRoutes);
router.use('/subcategories', subCategoryRoutes);
router.use('/types', typeRoutes);
router.use('/services', require('./service.routes'));
router.use('/addresses', require('./address.routes'));
router.use('/bookings', require('./booking.routes'));

module.exports = router;
