const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const YEAR = 365 * DAY;

type DurationFormatOptions = {
  decimalHours?: boolean;
};

const formatDecimalHours = (diffMs: number): string => {
  const hours = Number((diffMs / HOUR).toFixed(2));
  return `${hours} hour${hours !== 1 ? 's' : ''}`;
};

const formatDuration = (diffMs: number, options?: DurationFormatOptions): string => {
  if (options?.decimalHours) {
    return formatDecimalHours(diffMs);
  }

  if (diffMs < HOUR) {
    const minutes = Math.max(1, Math.floor(diffMs / MINUTE));
    return `${minutes} minute${minutes !== 1 ? 's' : ''}`;
  }

  if (diffMs < DAY) {
    const hours = Math.floor(diffMs / HOUR);
    return `${hours} hour${hours !== 1 ? 's' : ''}`;
  }

  if (diffMs < YEAR) {
    const days = Math.floor(diffMs / DAY);
    return `${days} day${days !== 1 ? 's' : ''}`;
  }

  const years = Math.floor(diffMs / YEAR);
  return `${years} year${years !== 1 ? 's' : ''}`;
};

export const getRelativeTime = (inputDate: Date | string | number): string => {
  const now: Date = new Date();
  const date: Date = new Date(inputDate);

  const diffMs: number = Math.abs(now.getTime() - date.getTime());

  return formatDuration(diffMs);
};

export const getDurationBetween = (
  startDate: Date,
  endDate: Date,
  options?: DurationFormatOptions,
): string => {
  const diffMs = Math.abs(endDate.getTime() - startDate.getTime());
  return formatDuration(diffMs, options);
};
