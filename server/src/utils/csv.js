/**
 * Quotes one CSV cell. Cells that start with = + - @ tab or carriage return get a
 * leading apostrophe so Excel/Sheets show them as text instead of running a formula.
 */
function escapeCsvCell(val) {
  let text = String(val ?? '');
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  return `"${text.replace(/"/g, '""')}"`;
}

module.exports = { escapeCsvCell };
