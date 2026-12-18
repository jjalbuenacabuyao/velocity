const counters = new Map<string, number>();

/**
 * A DOM id that is unique per call. Row- and card-sized widgets render once per
 * issue, so a fixed `id`/`for` pair would point every label at the first
 * control on the page and leave the rest unnamed.
 */
export function nextControlId(prefix: string): string {
  const next = (counters.get(prefix) ?? 0) + 1;
  counters.set(prefix, next);
  return `${prefix}-${next}`;
}
