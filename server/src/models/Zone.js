const mongoose = require('mongoose');

const priceCapSchema = new mongoose.Schema(
  {
    capacityLitres: {
      type: Number,
      required: true,
      min: 1000,
    },
    maxPrice: {
      type: Number,
      required: true,
      min: 100,
    },
  },
  { _id: false }
);

const zoneSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    ward: {
      type: String,
      required: true,
      trim: true,
    },
    center: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number], // [lng, lat]
        required: true,
      },
    },
    radiusKm: {
      type: Number,
      default: 4.5,
    },
    priceCaps: {
      type: [priceCapSchema],
      default: [],
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  { timestamps: true }
);

zoneSchema.index({ center: '2dsphere' });

module.exports = mongoose.model('Zone', zoneSchema);
