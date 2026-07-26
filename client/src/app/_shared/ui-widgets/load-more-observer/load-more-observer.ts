import {
  AfterViewInit,
  Directive,
  ElementRef,
  inject,
  OnDestroy,
  output,
} from '@angular/core';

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
