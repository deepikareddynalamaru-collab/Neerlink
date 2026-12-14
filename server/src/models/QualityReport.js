const mongoose = require('mongoose');

const WATER_SOURCES = ['Cauvery treated', 'Borewell', 'Tertiary-treated'];

const qualityReportSchema = new mongoose.Schema(
  {
    supplier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SupplierProfile',
      required: true,
      index: true,
    },
    sourceType: {
      type: String,
      enum: WATER_SOURCES,
      required: true,
    },
    testDate: {
      type: Date,
      required: true,
    },
    fileUrl: {
      type: String,
      required: true,
    },
    fileName: {
      type: String,
      default: 'water-quality-report.pdf',
    },
    labName: {
      type: String,
      default: 'NABL Certified Water Lab',
    },
    tdsLevel: {
      type: Number,
      default: null,
    },
    phLevel: {
      type: Number,
      default: null,
    },
    isExpired: {
      type: Boolean,
      default: false,
      index: true,
    },
    reminderSent: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

qualityReportSchema.index({ supplier: 1, testDate: -1 });

module.exports = {
  QualityReport: mongoose.model('QualityReport', qualityReportSchema),
  WATER_SOURCES,
};
