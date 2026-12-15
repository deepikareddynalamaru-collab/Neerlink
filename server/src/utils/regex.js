/** Escapes text so it matches literally inside a RegExp (no user-controlled patterns). */
function escapeRegex(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = { escapeRegex };
