const multer = require('multer');
const path = require('path');
const fs = require('fs');
const ApiError = require('../utils/ApiError');
const { cloudinary, cloudinaryConfigured } = require('../config/cloudinary');

const uploadDir = path.resolve(__dirname, '../../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const allowedMimeTypes = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
];

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '';
    const base = path.basename(file.originalname, ext).replace(/[^a-zA-Z0-9_-]/g, '_');
    cb(null, `${Date.now()}-${base}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!allowedMimeTypes.includes(file.mimetype)) {
      return cb(new ApiError(400, 'Only JPEG, PNG, WEBP images and PDF files are allowed'));
    }
    return cb(null, true);
  },
});

async function resolveUploadedFileUrl(file) {
  if (!file) return null;
  if (cloudinaryConfigured && cloudinary) {
    try {
      const result = await cloudinary.uploader.upload(file.path, {
        folder: 'neerlink',
        resource_type: 'auto',
      });
      fs.unlink(file.path, () => {});
      return {
        url: result.secure_url,
        name: file.originalname,
        mimeType: file.mimetype,
      };
    } catch {
      // Fall back to local file URL
    }
  }
  return {
    url: `/uploads/${file.filename}`,
    name: file.originalname,
    mimeType: file.mimetype,
  };
}

module.exports = { upload, resolveUploadedFileUrl };
