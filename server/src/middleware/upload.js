const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const ApiError = require('../utils/ApiError');
const { cloudinary, cloudinaryConfigured } = require('../config/cloudinary');

const uploadDir = path.resolve(__dirname, '../../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// The saved extension comes from this table, never from the uploaded file name,
// so a file named "x.html" sent as image/png is stored as ".png".
const EXTENSION_BY_MIME = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
};

// The first bytes of each allowed type. The mimetype header is chosen by the
// uploader, so the file's real contents are checked against it after upload.
function matchesSignature(mimeType, head) {
  switch (mimeType) {
    case 'image/jpeg':
      return head.length >= 3 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    case 'image/png':
      return head.length >= 8 && head.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    case 'image/webp':
      return head.length >= 12 && head.toString('ascii', 0, 4) === 'RIFF' && head.toString('ascii', 8, 12) === 'WEBP';
    case 'application/pdf':
      return head.length >= 5 && head.toString('ascii', 0, 5) === '%PDF-';
    default:
      return false;
  }
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    // Random, unguessable names: a stored file's URL can't be guessed from its upload name or time.
    cb(null, `${crypto.randomBytes(16).toString('hex')}${EXTENSION_BY_MIME[file.mimetype]}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 5 },
  fileFilter: (req, file, cb) => {
    if (!EXTENSION_BY_MIME[file.mimetype]) {
      return cb(new ApiError(400, 'Only JPEG, PNG, WEBP images and PDF files are allowed'));
    }
    return cb(null, true);
  },
});

function collectFiles(req) {
  if (req.file) return [req.file];
  if (Array.isArray(req.files)) return req.files;
  if (req.files && typeof req.files === 'object') return Object.values(req.files).flat();
  return [];
}

function removeFiles(files) {
  for (const file of files) {
    if (file?.path) fs.unlink(file.path, () => {});
  }
}

/**
 * Runs after multer. Rejects the whole request, and deletes every file it saved,
 * if any file's contents don't match its declared type.
 */
async function verifyUploadedFiles(req, res, next) {
  const files = collectFiles(req);
  try {
    for (const file of files) {
      const handle = await fs.promises.open(file.path, 'r');
      const head = Buffer.alloc(12);
      let bytesRead = 0;
      try {
        ({ bytesRead } = await handle.read(head, 0, 12, 0));
      } finally {
        await handle.close();
      }
      if (!matchesSignature(file.mimetype, head.subarray(0, bytesRead))) {
        removeFiles(files);
        return next(new ApiError(400, 'File contents do not match its type. Upload a real JPEG, PNG, WEBP or PDF.'));
      }
    }
    return next();
  } catch (err) {
    removeFiles(files);
    return next(err);
  }
}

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

module.exports = { upload, verifyUploadedFiles, resolveUploadedFileUrl, matchesSignature };
