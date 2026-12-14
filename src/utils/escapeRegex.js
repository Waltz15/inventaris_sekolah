// Escape karakter spesial regex agar input user (mis. "(" atau ".*") tidak
// menyebabkan error 500 atau pencarian yang lambat (ReDoS).
const escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

module.exports = escapeRegex;
