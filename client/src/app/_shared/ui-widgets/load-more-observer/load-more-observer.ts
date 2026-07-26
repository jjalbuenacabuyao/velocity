import {
  AfterViewInit,
  Directive,
  ElementRef,
  inject,
  OnDestroy,
  output,
} from '@angular/core';

/**
 * Fires `nearEnd` once its host becomes visible (with a lead-in margin), via
 * IntersectionObserver — used as an end-of-list sentinel to trigger loading
 * the next keyset page as the user scrolls near the bottom of a feed. Works
 * inside a scrollable ancestor (e.g. an `overflow-y-auto` container) without
 * needing an explicit `root`, since the browser's intersection calculation
 * already accounts for clipping by scrollable ancestors.
 */
@Directive({
  selector: '[velLoadMoreObserver]',
})
export class LoadMoreObserver implements AfterViewInit, OnDestroy {
  readonly nearEnd = output<void>();

  private readonly elementRef = inject(ElementRef<HTMLElement>);
  private observer: IntersectionObserver | null = null;

  ngAfterViewInit() {
    this.observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          this.nearEnd.emit();
        }
      },
      { rootMargin: '200px' },
    );
    this.observer.observe(this.elementRef.nativeElement);
  }

  ngOnDestroy() {
    this.observer?.disconnect();
  }
}
