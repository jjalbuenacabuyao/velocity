import { DateTime } from 'luxon';

export function localTimeZone(): string {
  return DateTime.local().zoneName;
}
