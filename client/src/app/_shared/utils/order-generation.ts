const MIN_CHAR = 48; // '0'
const MAX_CHAR = 122; // 'z'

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
    const nextCode = i < n.length ? n.charCodeAt(i) : MAX_CHAR;

    if (nextCode - prevCode > 1) {
      const midCode = Math.floor((prevCode + nextCode) / 2);
      return prefix + String.fromCharCode(midCode);
    }

    prefix += String.fromCharCode(prevCode);
    i++;
  }
}

export function compareOrder(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
