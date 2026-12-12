/**
 * Pure logic tests - no database needed.
 *   npm run test:unit
 */
const { canTransition, allowedNextStatuses } = require('../src/utils/statusFlow');
const { normalise, similarity, findSimilar } = require('../src/utils/duplicate');

describe('status workflow', () => {
  test.each([
    ['open', 'in-progress'],
    ['in-progress', 'resolved'],
    ['in-progress', 'open'],
    ['resolved', 'closed'],
    ['resolved', 'in-progress'],
    ['closed', 'open'],
  ])('allows %s -> %s', (from, to) => {
    expect(canTransition(from, to)).toBe(true);
  });

  test.each([
    ['open', 'closed'],
    ['open', 'resolved'],
    ['in-progress', 'closed'],
    ['closed', 'resolved'],
    ['closed', 'in-progress'],
    ['open', 'open'],
  ])('blocks %s -> %s', (from, to) => {
    expect(canTransition(from, to)).toBe(false);
  });

  test('unknown status has no next steps', () => {
    expect(allowedNextStatuses('archived')).toEqual([]);
  });
});

describe('duplicate detection', () => {
  test('normalise joins split words like "log in"', () => {
    expect(normalise('Unable to Log-In!')).toBe('unable to login');
    expect(normalise('Sign up page')).toBe('signup page');
  });

  const loginReports = ['Login button not responding', 'Unable to log in', 'Login functionality broken'];

  test.each(loginReports.flatMap((a) => loginReports.filter((b) => b !== a).map((b) => [a, b])))(
    '"%s" and "%s" are flagged as duplicates',
    (a, b) => {
      expect(similarity(a, b)).toBeGreaterThanOrEqual(0.5);
    }
  );

  test('unrelated titles are not flagged', () => {
    expect(similarity('Login button not responding', 'Dark mode colours wrong')).toBeLessThan(0.5);
    expect(similarity('Unable to log in', 'Dashboard chart not loading')).toBeLessThan(0.5);
  });

  test('catches small typos', () => {
    expect(similarity('Loging button broken', 'Login button not responding')).toBeGreaterThanOrEqual(0.5);
  });

  test('findSimilar returns best matches first and respects the limit', () => {
    const candidates = [
      { title: 'Dark mode colours wrong' },
      { title: 'Login functionality broken' },
      { title: 'Login button not responding' },
      { title: 'Footer overlaps on mobile' },
    ];
    const result = findSimilar('Unable to log in', candidates, { limit: 1 });
    expect(result).toHaveLength(1);
    expect(result[0].candidate.title).toMatch(/login/i);
  });

  test('a title made only of filler words matches nothing', () => {
    expect(findSimilar('it is not working', [{ title: 'Login not working' }])).toEqual([]);
  });
});

describe('CSV writer', () => {
  const { toCsv } = require('../src/utils/csv');

  test('quotes fields, doubles quotes and keeps commas and new lines inside cells', () => {
    expect(toCsv(['A', 'B'], [['x, y', 'say "hi"\nthere']])).toBe('"A","B"\r\n"x, y","say ""hi""\nthere"');
  });

  test('neutralises spreadsheet formulas', () => {
    expect(toCsv(['A'], [['=1+1'], ['+cmd'], ['-2'], ['@SUM(A1)']])).toBe('"A"\r\n"\'=1+1"\r\n"\'+cmd"\r\n"\'-2"\r\n"\'@SUM(A1)"');
  });

  test('empty values become empty cells', () => {
    expect(toCsv(['A', 'B'], [[null, undefined]])).toBe('"A","B"\r\n"",""');
  });
});
