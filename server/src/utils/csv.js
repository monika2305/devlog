/**
 * Minimal CSV writer (RFC 4180): quotes every field and doubles inner quotes.
 * Fields that start with = + - @ are prefixed with ' so spreadsheet apps do
 * not run them as formulas (CSV injection).
 */
function cell(value) {
  let text = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

function toCsv(headers, rows) {
  return [headers, ...rows].map((row) => row.map(cell).join(',')).join('\r\n');
}

module.exports = { toCsv };
