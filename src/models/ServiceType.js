const mongoose = require('mongoose');

/**
 * How a service is delivered, chosen when a provider lists a service,
 * e.g. "Home Visit", "At Shop", "Online".
 * Collection name stays `types`, as in the original project.
 */
const serviceTypeSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true, maxlength: 60 },
  },
  { timestamps: true, versionKey: false, collection: 'types' },
);

module.exports = mongoose.model('ServiceType', serviceTypeSchema);
