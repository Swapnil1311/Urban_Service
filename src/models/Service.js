const mongoose = require('mongoose');

const { ObjectId } = mongoose.Schema.Types;

/** A service a provider offers, e.g. "Kitchen sink repair, ₹499, Ahmedabad". */
const serviceSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 2000, default: '' },
    category: { type: ObjectId, ref: 'Category', required: true, index: true },
    subCategory: { type: ObjectId, ref: 'SubCategory', required: true },
    type: { type: ObjectId, ref: 'ServiceType', required: true },
    price: { type: Number, required: true, min: 0 },
    area: { type: String, trim: true, maxlength: 120, default: '' },
    city: { type: String, required: true, trim: true, maxlength: 80, index: true },
    state: { type: String, required: true, trim: true, maxlength: 80 },
    provider: { type: ObjectId, ref: 'User', required: true, index: true },
    image: {
      url: { type: String, default: null },
      // Cloudinary id, needed to delete or replace the image later.
      publicId: { type: String, default: null },
    },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, versionKey: false },
);

module.exports = mongoose.model('Service', serviceSchema);
