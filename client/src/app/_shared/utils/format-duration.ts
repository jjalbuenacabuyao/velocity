/** "1h 30m". */
export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;

  return (
    [hours && `${hours}h`, rest && `${rest}m`].filter(Boolean).join(' ') || '0m'
  );
}

/** Roughly: "40 minutes", "5 hours" or "3.2 days". */
export function formatElapsed(hours: number): string {
  if (hours < 1) return countOf(Math.round(hours * 60), 'minute');
  if (hours < 23.5) return countOf(Math.round(hours), 'hour');

  return countOf(Math.round((hours / 24) * 10) / 10, 'day');
}

function countOf(count: number, unit: string): string {
  return `${count} ${unit}${count === 1 ? '' : 's'}`;
}
