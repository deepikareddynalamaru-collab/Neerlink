const express = require('express');
const { QualityReport, SupplierProfile } = require('../models');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const { authenticate, authorize } = require('../middleware/auth');
const { upload, verifyUploadedFiles, resolveUploadedFileUrl } = require('../middleware/upload');

const router = express.Router();

router.post(
  '/quality-reports',
  authenticate,
  authorize('SUPPLIER'),
  upload.single('report'),
  verifyUploadedFiles,
  asyncHandler(async (req, res) => {
    const supplier = await SupplierProfile.findOne({ user: req.user.id });
    if (!supplier) {
      throw new ApiError(400, 'Please create your supplier profile first');
    }

    const { sourceType, testDate, labName, tdsLevel, phLevel, fileUrl: fallbackUrl } = req.body;
    if (!sourceType || !['Cauvery treated', 'Borewell', 'Tertiary-treated'].includes(sourceType)) {
      throw new ApiError(400, 'Valid sourceType is required (Cauvery treated, Borewell, Tertiary-treated)');
    }
    if (!testDate || Number.isNaN(new Date(testDate).getTime())) {
      throw new ApiError(400, 'Valid testDate is required');
    }

    let resolvedUrl = fallbackUrl || '';
    let fileName = 'water-quality-report.pdf';
    if (req.file) {
      const uploaded = await resolveUploadedFileUrl(req.file);
      resolvedUrl = uploaded.url;
      fileName = uploaded.name;
    }

    if (!resolvedUrl) {
      throw new ApiError(400, 'Please upload a water quality test report file (PDF or image)');
    }

    const parsedDate = new Date(testDate);
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const isExpired = parsedDate < thirtyDaysAgo;

    const report = await QualityReport.create({
      supplier: supplier._id,
      sourceType,
      testDate: parsedDate,
      fileUrl: resolvedUrl,
      fileName,
      labName: labName || 'NABL Certified Water Lab',
      tdsLevel: tdsLevel ? Number(tdsLevel) : null,
      phLevel: phLevel ? Number(phLevel) : null,
      isExpired,
    });

    return sendSuccess(res, {
      statusCode: 201,
      message: isExpired
        ? 'Quality report uploaded (note: test date is older than 30 days and marked Expired)'
        : 'Quality report uploaded',
      data: report,
    });
  })
);

router.get(
  '/suppliers/:id/quality-reports',
  asyncHandler(async (req, res) => {
    const reports = await QualityReport.find({ supplier: req.params.id }).sort({ testDate: -1 });
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const formatted = reports.map((r) => ({
      ...r.toObject(),
      isExpired: r.isExpired || new Date(r.testDate) < thirtyDaysAgo,
    }));

    return sendSuccess(res, {
      message: 'Quality reports retrieved',
      data: formatted,
    });
  })
);

module.exports = router;
