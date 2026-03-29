export const generateLexicographicalOrder = (
  prev: string | null, 
  next: string | null
): string => {
  const MIN_CHAR = 48; // '0'
  const MAX_CHAR = 122; // 'z'

  if (!prev && !next) {
    return 'm'; // middle
  }
  if (!prev) {
    const c = next!.charCodeAt(0);
    return String.fromCharCode(Math.max(c - 1, MIN_CHAR));
  }

  if (!next) {
    const c = prev.charCodeAt(prev.length - 1);
    return String.fromCharCode(Math.min(c + 1, MAX_CHAR));
  }

  let i = 0;
  let prefix = '';
  while (true) {
    const prevCode = i < prev.length ? prev.charCodeAt(i) : MIN_CHAR;
    const nextCode = i < next.length ? next.charCodeAt(i) : MAX_CHAR;
    if (nextCode - prevCode > 1) {
      const midCode = Math.floor((prevCode + nextCode) / 2);
      return prefix + String.fromCharCode(midCode);
    }
    prefix += String.fromCharCode(prevCode);
    i++;
  }
};

export const generateLastOrder = (prev: string | null) => generateLexicographicalOrder(prev, null);
export const generateTopOrder = (first: string | null) => generateLexicographicalOrder(null, first);
