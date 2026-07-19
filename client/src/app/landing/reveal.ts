import { Directive, ElementRef, OnDestroy, inject, input } from '@angular/core';

// Reveals an element once it scrolls into view by adding `.is-revealed`, which
// the section stylesheets pair with their own `.reveal` starting state.
@Directive({
  selector: '[velReveal]',
  host: {
    class: 'reveal',
    '[style.--rise-delay.ms]': 'velRevealDelay()',
  },
})
export class Reveal implements OnDestroy {
  readonly velRevealDelay = input(0);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  private readonly observer = this.observe();

  private observe(): IntersectionObserver | null {
    const element = this.host.nativeElement;

    // Reduced motion, or environments without the API (jsdom in unit tests):
    // show the content immediately rather than leaving it stuck at opacity 0.
    const prefersReducedMotion =
      typeof matchMedia !== 'undefined' &&
      matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion || typeof IntersectionObserver === 'undefined') {
      element.classList.add('is-revealed');
      return null;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) {
            continue;
          }

          element.classList.add('is-revealed');
          observer.unobserve(element);
        }
      },
      { threshold: 0.15, rootMargin: '0px 0px -10% 0px' },
    );

    observer.observe(element);

    return observer;
  }

  ngOnDestroy() {
    this.observer?.disconnect();
  }
}
