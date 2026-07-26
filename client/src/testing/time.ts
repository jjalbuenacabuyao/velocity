import { DateTime, Settings } from 'luxon';

const DEFAULT_ZONE = Settings.defaultZone;

/**
 * Pins Luxon's clock *and* its default zone to UTC, so date bucketing is
 * identical on every developer machine and in CI (this repo is developed in
 * Asia/Manila, CI usually runs UTC — without this, "today" straddles a day
 * boundary and the issue-date-filter specs flake by timezone).
 *
 * Prefer this over `vi.useFakeTimers()` for anything reading `DateTime.now()`:
 * fake timers also replace `setTimeout`, which deadlocks TanStack Query and
 * RealtimeSocket's reconnect backoff. Undone by the global `afterEach`.
 */
export function freezeClock(iso: string): void {
  const millis = DateTime.fromISO(iso, { zone: 'utc' }).toMillis();
  Settings.now = () => millis;
  Settings.defaultZone = 'utc';
}

export function thawClock(): void {
  Settings.now = () => Date.now();
  Settings.defaultZone = DEFAULT_ZONE;
}
