const mongoose = require('mongoose');

/** Second level, always inside one category, e.g. Plumbing → "Tap & Mixer Repair". */
const subCategorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: true,
      index: true,
    },
  },
  { timestamps: true, versionKey: false },
);

// The same name may exist in two categories, but not twice in one.
subCategorySchema.index({ category: 1, name: 1 }, { unique: true });

module.exports = mongoose.model('SubCategory', subCategorySchema);
