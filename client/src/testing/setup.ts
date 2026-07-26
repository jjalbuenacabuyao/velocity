import { supabase } from '@core/auth';
import { resetFixtureIds } from './fixtures';
import { thawClock } from './time';

/**
 * Global test setup, wired via the `setupFiles` option on the `test` target.
 * Runs after the builder has initialised the Angular TestBed.
 */

// --- jsdom gaps -------------------------------------------------------------
// jsdom implements none of these, and BreakpointService, hlm-sidebar, gantt,
// load-more-observer and virtual-scroll-load-more all reach for them at
// construction time.

if (!window.matchMedia) {
  window.matchMedia = ((queryString: string) => {
    const listeners = new Set<(event: MediaQueryListEvent) => void>();

    return {
      matches: false,
      media: queryString,
      onchange: null,
      addEventListener: (_type: string, handler: any) => listeners.add(handler),
      removeEventListener: (_type: string, handler: any) =>
        listeners.delete(handler),
      // Deprecated API, still used by some CDK code paths.
      addListener: (handler: any) => listeners.add(handler),
      removeListener: (handler: any) => listeners.delete(handler),
      dispatchEvent: () => false,
    } as unknown as MediaQueryList;
  }) as typeof window.matchMedia;
}

class NoopObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
  takeRecords(): [] {
    return [];
  }
}

globalThis.ResizeObserver ??= NoopObserver as unknown as typeof ResizeObserver;
globalThis.IntersectionObserver ??=
  NoopObserver as unknown as typeof IntersectionObserver;

Element.prototype.scrollTo ??= function scrollTo() {};
Element.prototype.scrollIntoView ??= function scrollIntoView() {};

// jsdom implements no editing commands; the rich-text editor widget calls these
// on every formatting action.
document.execCommand ??= (() => false) as typeof document.execCommand;
document.queryCommandState ??= (() =>
  false) as typeof document.queryCommandState;

// --- Supabase ---------------------------------------------------------------
// The client is constructed at module load with `autoRefreshToken: true`, which
// starts a setInterval. The builder runs with `isolate: false`, so that ticker
// would otherwise live for the whole run.
void supabase.auth.stopAutoRefresh();

// --- per-test hygiene -------------------------------------------------------

beforeEach(() => {
  // `storage()` signals from @signality/core are localStorage-backed, and one
  // jsdom storage is shared across every spec in a worker.
  localStorage.clear();
  sessionStorage.clear();
  resetFixtureIds();
});

afterEach(() => {
  vi.restoreAllMocks();
  // restoreAllMocks only undoes spies — a plain `vi.fn()` stub declared at
  // describe scope keeps its call history, so assertions like
  // `mock.calls[0]` would otherwise see the previous test's call.
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  thawClock();
});
