/* Stable colours derived from a string, for avatars and project tiles. */
const PALETTE = ['#4f46e5', '#0891b2', '#059669', '#d97706', '#db2777', '#7c3aed', '#2563eb', '#dc2626', '#0d9488', '#9333ea'];

export function colorFor(text = '') {
  let hash = 5381; // djb2 (xor variant): spreads short names well across the palette
  for (let i = 0; i < text.length; i += 1) hash = ((hash * 33) ^ text.charCodeAt(i)) >>> 0;
  return PALETTE[hash % PALETTE.length];
}
