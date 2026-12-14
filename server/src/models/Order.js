const mongoose = require('mongoose');

const ORDER_STATUSES = [
  'REQUESTED',
  'ACCEPTED',
  'ON_THE_WAY',
  'DELIVERED',
  'COMPLETED',
  'REJECTED',
  'CANCELLED',
  'EXPIRED',
];

const statusHistorySchema = new mongoose.Schema(
  {
    status: { type: String, enum: ORDER_STATUSES, required: true },
    note: { type: String, default: '' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderCode: {
      type: String,
      unique: true,
      index: true,
    },
    citizen: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    supplier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SupplierProfile',
      required: true,
      index: true,
    },
    listing: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TankerListing',
      required: true,
    },
    zone: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Zone',
      required: true,
      index: true,
    },
    capacityLitres: {
      type: Number,
      required: true,
    },
    lockedPrice: {
      type: Number,
      required: true,
      min: 100,
    },
    zoneCapAtBooking: {
      type: Number,
      default: null,
    },
    priceBadgeAtBooking: {
      type: String,
      enum: ['GREEN', 'AMBER', 'RED'],
      default: 'GREEN',
    },
    address: {
      type: String,
      required: true,
      trim: true,
      maxlength: 300,
    },
    location: {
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
    slotDate: {
      type: String,
      required: true,
    },
    slotTime: {
      type: String,
      required: true,
    },
    notes: {
      type: String,
      default: '',
      maxlength: 400,
    },
    status: {
      type: String,
      enum: ORDER_STATUSES,
      default: 'REQUESTED',
      index: true,
    },
    statusHistory: {
      type: [statusHistorySchema],
      default: [],
    },
    paymentStatus: {
      type: String,
      enum: ['PENDING', 'PAID'],
      default: 'PENDING',
    },
    paymentMethod: {
      type: String,
      default: 'PAY_ON_DELIVERY',
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
  },
  { timestamps: true }
);

orderSchema.index({ location: '2dsphere' });
orderSchema.index({ status: 1, expiresAt: 1 });
orderSchema.index({ citizen: 1, createdAt: -1 });
orderSchema.index({ supplier: 1, createdAt: -1 });

orderSchema.pre('save', function generateOrderCode(next) {
  if (!this.orderCode) {
    const suffix = Math.floor(100000 + Math.random() * 900000);
    this.orderCode = `NL-${suffix}`;
  }
  next();
});

module.exports = {
  Order: mongoose.model('Order', orderSchema),
  ORDER_STATUSES,
};
