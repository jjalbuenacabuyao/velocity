import { ApplicationRef, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { BreakpointService } from '../breakpoint-service';

const MOBILE_QUERY = '(max-width: 767px)';

type Handler = (event: MediaQueryListEvent) => void;

/**
 * Replaces the global stub from `src/testing/setup.ts` with one this spec can
 * drive, and records the listeners so teardown can be asserted.
 */
function installMatchMedia(matches: boolean) {
  const handlers = new Set<Handler>();
  const removed: Handler[] = [];

  const matchMedia = vi.fn((query: string) => ({
    matches,
    media: query,
    addEventListener: (_type: string, handler: Handler) =>
      handlers.add(handler),
    removeEventListener: (_type: string, handler: Handler) => {
      removed.push(handler);
      handlers.delete(handler);
    },
  }));

  // In jsdom `globalThis === window === document.defaultView`, so stubbing the
  // global is enough for the service to pick this up.
  vi.stubGlobal('matchMedia', matchMedia);

  return {
    matchMedia,
    emit: (next: boolean) =>
      handlers.forEach((handler) =>
        handler({ matches: next } as MediaQueryListEvent),
      ),
    removed,
  };
}

@Component({ template: '' })
class Host {}

/**
 * `afterNextRender` only fires once the application has rendered, so the
 * service must be resolved inside a live component fixture rather than
 * standalone via TestBed.inject().
 */
async function renderWithService() {
  const fixture = TestBed.createComponent(Host);
  const service = TestBed.inject(BreakpointService);
  await fixture.whenStable();
  await TestBed.inject(ApplicationRef).whenStable();

  return { fixture, service };
}

describe('BreakpointService', () => {
  it('starts false before the first render', () => {
    installMatchMedia(true);

    expect(TestBed.inject(BreakpointService).isMobile()).toBe(false);
  });

  it('adopts the media query result after render', async () => {
    const media = installMatchMedia(true);
    const { service } = await renderWithService();

    expect(media.matchMedia).toHaveBeenCalledWith(MOBILE_QUERY);
    expect(service.isMobile()).toBe(true);
  });

  it('stays false on a wide viewport', async () => {
    installMatchMedia(false);
    const { service } = await renderWithService();

    expect(service.isMobile()).toBe(false);
  });

  it('tracks later viewport changes', async () => {
    const media = installMatchMedia(false);
    const { service } = await renderWithService();

    media.emit(true);
    expect(service.isMobile()).toBe(true);

    media.emit(false);
    expect(service.isMobile()).toBe(false);
  });

  it('unsubscribes from the media query on destroy', async () => {
    const media = installMatchMedia(false);
    const { fixture } = await renderWithService();

    fixture.destroy();
    TestBed.resetTestingModule();

    expect(media.removed.length).toBeGreaterThan(0);
  });

  it('exposes isMobile as a read-only signal', () => {
    const service = TestBed.inject(BreakpointService);

    expect('set' in service.isMobile).toBe(false);
  });
});
