const MIN_CHAR = 48; // '0'
const MAX_CHAR = 122; // 'z'

/**
 * Returns an order string that sorts strictly between `prev` and `next`
 * (plain lexicographic/byte comparison), so a single item can be reordered
 * without renumbering its neighbours.
 *
 * - `(null, null)` => a starting middle key.
 * - `(null, next)` => a key that sorts before `next`.
 * - `(prev, null)` => a key that sorts after `prev`.
 * - `(prev, next)` => a key strictly between the two.
 *
 * Callers must pass neighbours already in order (`prev < next`). A null bound is
 * treated as `'0'`-padded (lower) or `'z'`-padded (upper), which unifies the
 * append/prepend/between cases. The only unreachable edge is inserting before an
 * all-`'0'` key, which this generator never emits.
 */
export function generateLexicographicalOrder(
  prev: string | null,
  next: string | null,
): string {
  if (!prev && !next) return 'm';

  const p = prev ?? '';
  const n = next ?? '';

  let i = 0;
  let prefix = '';
  while (true) {
    const prevCode = i < p.length ? p.charCodeAt(i) : MIN_CHAR;
    // No upper bound (append), or ran off the end of `next`, => treat as MAX.
    const nextCode = i < n.length ? n.charCodeAt(i) : MAX_CHAR;

    if (nextCode - prevCode > 1) {
      const midCode = Math.floor((prevCode + nextCode) / 2);
      return prefix + String.fromCharCode(midCode);
    }

    prefix += String.fromCharCode(prevCode);
    i++;
  }
}

/**
 * Compares two order strings by byte/code-point order — the same ordering
 * `generateLexicographicalOrder` is built on. Use this (not `localeCompare`,
 * whose locale collation disagrees, e.g. it sorts 'V' and 'h'
 * case-insensitively) whenever sorting entities by their `order` field.
 */
export function compareOrder(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
