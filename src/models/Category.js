const mongoose = require('mongoose');

/** Top level grouping, e.g. "Plumbing", "Salon & Beauty". */
const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true, maxlength: 60 },
  },
  { timestamps: true, versionKey: false },
);

module.exports = mongoose.model('Category', categorySchema);
