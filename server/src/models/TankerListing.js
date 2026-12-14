const mongoose = require('mongoose');

const tankerListingSchema = new mongoose.Schema(
  {
    supplier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SupplierProfile',
      required: true,
      index: true,
    },
    capacityLitres: {
      type: Number,
      required: true,
      enum: [3000, 6000, 9000, 12000, 15000, 20000],
    },
    price: {
      type: Number,
      required: true,
      min: 100,
    },
    isAvailable: {
      type: Boolean,
      default: true,
      index: true,
    },
    etaMinutes: {
      type: Number,
      default: 45,
      min: 10,
      max: 480,
    },
    description: {
      type: String,
      default: '',
      maxlength: 300,
    },
    isAboveCap: {
      type: Boolean,
      default: false,
      index: true,
    },
    worstPriceBadge: {
      type: String,
      enum: ['GREEN', 'AMBER', 'RED'],
      default: 'GREEN',
    },
  },
  { timestamps: true }
);

tankerListingSchema.index({ supplier: 1, capacityLitres: 1 });

module.exports = mongoose.model('TankerListing', tankerListingSchema);
