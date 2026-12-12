/**
 * Duplicate detection for issue titles.
 *
 * Why not just a MongoDB text index? A text index matches whole words, so
 * "Unable to log in" (tokens "log", "in") never matches "Login button not
 * responding" (token "login"). Instead we:
 *
 *   1. Normalise the title: lowercase, strip punctuation, join common split
 *      words ("log in" -> "login"), drop filler and generic symptom words.
 *   2. Score each candidate with two signals:
 *        - keyword overlap  = shared keywords / keywords in the shorter title
 *        - trigram similarity (Dice) on the normalised text, to catch typos
 *   3. Combine them: score = 0.7 * overlap + 0.3 * trigram.
 *
 * Small teams have tens to hundreds of open issues, so comparing in Node is
 * fast and needs no extra service.
 */

const COMPOUNDS = [
  [/\blog\s+in\b/g, 'login'],
  [/\bsign\s+in\b/g, 'login'],
  [/\bsignin\b/g, 'login'],
  [/\blog\s+out\b/g, 'logout'],
  [/\bsign\s+out\b/g, 'logout'],
  [/\bsign\s+up\b/g, 'signup'],
  [/\bset\s+up\b/g, 'setup'],
  [/\bcheck\s+out\b/g, 'checkout'],
  [/\bdrop\s+down\b/g, 'dropdown'],
  [/\bdark\s+mode\b/g, 'darkmode'],
];

// Filler words plus generic "something is wrong" words. These describe a
// symptom but not *what* is broken, so they should not drive a match.
const STOPWORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'am', 'to', 'of', 'in', 'on', 'at', 'for',
  'with', 'and', 'or', 'but', 'not', 'no', 'can', 'cant', 'cannot', 'could', 'unable', 'does', 'doesnt',
  'do', 'dont', 'did', 'didnt', 'it', 'its', 'this', 'that', 'my', 'i', 'we', 'when', 'after', 'while',
  'from', 'into', 'then', 'than', 'any', 'all', 'some', 'very', 'still', 'again', 'just', 'getting', 'get',
  'gets', 'got', 'some', 'by', 'as', 'if', 'so', 'up', 'out',
  'broken', 'working', 'work', 'works', 'responding', 'respond', 'responsive', 'unresponsive',
  'functionality', 'function', 'feature', 'issue', 'issues', 'bug', 'bugs', 'error', 'errors',
  'problem', 'problems', 'fail', 'fails', 'failed', 'failing', 'wrong', 'properly', 'correctly',
]);

function normalise(title) {
  let text = String(title || '').toLowerCase();
  text = text.replace(/[^a-z0-9\s]/g, ' ');
  for (const [pattern, replacement] of COMPOUNDS) text = text.replace(pattern, replacement);
  return text.replace(/\s+/g, ' ').trim();
}

function singular(word) {
  return word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word;
}

function keywords(title) {
  return new Set(
    normalise(title)
      .split(' ')
      .filter((w) => w && !STOPWORDS.has(w))
      .map(singular)
  );
}

function trigrams(text) {
  const padded = `  ${text} `;
  const grams = new Set();
  for (let i = 0; i < padded.length - 2; i += 1) grams.add(padded.slice(i, i + 3));
  return grams;
}

function diceCoefficient(a, b) {
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  for (const g of a) if (b.has(g)) shared += 1;
  return (2 * shared) / (a.size + b.size);
}

function keywordOverlap(a, b) {
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  for (const w of a) if (b.has(w)) shared += 1;
  return shared / Math.min(a.size, b.size);
}

/** Similarity between two titles, from 0 (unrelated) to 1 (same). */
function similarity(titleA, titleB) {
  const kwA = keywords(titleA);
  const kwB = keywords(titleB);
  const overlap = keywordOverlap(kwA, kwB);
  const trigram = diceCoefficient(trigrams([...kwA].join(' ')), trigrams([...kwB].join(' ')));
  return Number((0.7 * overlap + 0.3 * trigram).toFixed(3));
}

const DEFAULT_THRESHOLD = 0.5;

/**
 * Returns the candidates most similar to `title`, best first.
 * @param {string} title
 * @param {Array<{title: string}>} candidates
 */
function findSimilar(title, candidates, { threshold = DEFAULT_THRESHOLD, limit = 3 } = {}) {
  if (keywords(title).size === 0) return [];
  return candidates
    .map((candidate) => ({ candidate, score: similarity(title, candidate.title) }))
    .filter((r) => r.score >= threshold)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

module.exports = { normalise, keywords, similarity, findSimilar, DEFAULT_THRESHOLD };
