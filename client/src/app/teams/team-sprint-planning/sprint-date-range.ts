import { Sprint } from '@_shared/types';
import { shortDate, shortDateRange } from '@_shared/utils';

export function sprintDateRange({ startDate, endDate }: Sprint): string {
  if (startDate && endDate) return shortDateRange(startDate, endDate);
  if (startDate) return `From ${shortDate(startDate)}`;
  if (endDate) return `Until ${shortDate(endDate)}`;

  return '';
}
