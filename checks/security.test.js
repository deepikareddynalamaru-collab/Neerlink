const test = require('node:test');
const assert = require('node:assert/strict');
const { escapeCsvCell } = require('../server/src/utils/csv');
const { escapeRegex } = require('../server/src/utils/regex');
const { matchesSignature } = require('../server/src/utils/fileSignature');

test('CSV cells that start like a formula are written as text', () => {
  assert.equal(escapeCsvCell('=HYPERLINK("x")'), '"\'=HYPERLINK(""x"")"');
  assert.equal(escapeCsvCell('Ravi'), '"Ravi"');
});

test('search text is matched literally, not as a pattern', () => {
  const pattern = new RegExp(`^${escapeRegex('(a+)+$')}$`);
  assert.equal(pattern.test('(a+)+$'), true);
  assert.equal(pattern.test('aaaa'), false);
});

test('uploads must really be the type they claim', () => {
  assert.equal(matchesSignature('application/pdf', Buffer.from('%PDF-1.7')), true);
  assert.equal(matchesSignature('image/png', Buffer.from('<html><script>')), false);
  assert.equal(matchesSignature('text/html', Buffer.from('%PDF-1.7')), false);
});
