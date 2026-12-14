const env = require('../config/env');

let cloudinaryConfigured = false;
let cloudinary = null;

if (env.cloudinary.cloudName && env.cloudinary.apiKey && env.cloudinary.apiSecret) {
  cloudinary = require('cloudinary').v2;
  cloudinary.config({
    cloud_name: env.cloudinary.cloudName,
    api_key: env.cloudinary.apiKey,
    api_secret: env.cloudinary.apiSecret,
  });
  cloudinaryConfigured = true;
}

module.exports = { cloudinary, cloudinaryConfigured };
