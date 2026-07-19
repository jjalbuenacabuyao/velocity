import {
  afterNextRender,
  DestroyRef,
  DOCUMENT,
  inject,
  Service,
  signal,
  type Signal,
} from '@angular/core';

// Below Tailwind's `md` breakpoint (768px) — matches the sidebar's mobile
// cutoff so the whole app flips to its mobile treatment at one point.
const MOBILE_QUERY = '(max-width: 767px)';

@Service()
export class BreakpointService {
  private readonly document = inject(DOCUMENT);
  private readonly window = this.document.defaultView;
  private readonly _isMobile = signal(false);

  /** True when the viewport is below the `md` (768px) breakpoint. */
  readonly isMobile: Signal<boolean> = this._isMobile.asReadonly();

  constructor() {
    const destroyRef = inject(DestroyRef);

    afterNextRender(() => {
      if (!this.window) return;

      const mediaQuery = this.window.matchMedia(MOBILE_QUERY);
      this._isMobile.set(mediaQuery.matches);

      const handler = (event: MediaQueryListEvent) =>
        this._isMobile.set(event.matches);
      mediaQuery.addEventListener('change', handler);

      destroyRef.onDestroy(() =>
        mediaQuery.removeEventListener('change', handler),
      );
    });
  }
}
