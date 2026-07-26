import {
  afterNextRender,
  DestroyRef,
  DOCUMENT,
  inject,
  Service,
  signal,
  type Signal,
} from '@angular/core';

const MOBILE_QUERY = '(max-width: 767px)';

@Service()
export class BreakpointService {
  private readonly document = inject(DOCUMENT);
  private readonly window = this.document.defaultView;
  private readonly _isMobile = signal(false);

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
