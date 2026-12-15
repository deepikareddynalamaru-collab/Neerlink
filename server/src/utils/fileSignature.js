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

module.exports = { matchesSignature };
