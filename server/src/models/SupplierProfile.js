const mongoose = require('mongoose');

const SUPPLIER_STATUSES = ['PENDING', 'VERIFIED', 'REJECTED', 'SUSPENDED'];

const documentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    url: { type: String, required: true },
    mimeType: { type: String, default: '' },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const supplierProfileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    businessName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    vehicleNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    phone: {
      type: String,
      required: true,
      trim: true,
    },
    zones: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Zone',
        index: true,
      },
    ],
    documents: {
      type: [documentSchema],
      default: [],
    },
    status: {
      type: String,
      enum: SUPPLIER_STATUSES,
      default: 'PENDING',
      index: true,
    },
    rejectionReason: {
      type: String,
      default: '',
    },
    suspensionReason: {
      type: String,
      default: '',
    },
    violationCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    isFlaggedForReview: {
      type: Boolean,
      default: false,
      index: true,
    },
    avgRating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    avgServiceRating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    avgTimeRating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    avgQualityRating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    totalReviews: {
      type: Number,
      default: 0,
      min: 0,
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number], // [lng, lat]
        default: [77.5946, 12.9716], // Bangalore default
      },
    },
  },
  { timestamps: true }
);

supplierProfileSchema.index({ location: '2dsphere' });
supplierProfileSchema.index({ status: 1, zones: 1 });

module.exports = {
  SupplierProfile: mongoose.model('SupplierProfile', supplierProfileSchema),
  SUPPLIER_STATUSES,
};
