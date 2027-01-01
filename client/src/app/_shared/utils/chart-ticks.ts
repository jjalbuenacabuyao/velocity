/** Round, whole numbers from 0 to at least `max`, some four of them. */
export function chartTicks(max: number): number[] {
  const rough = Math.max(max / 4, 1);
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10]
    .map((multiple) => multiple * magnitude)
    .find((candidate) => candidate >= rough)!;
  const steps = Math.max(1, Math.ceil(max / step));

  return Array.from({ length: steps + 1 }, (_, index) => index * step);
}
