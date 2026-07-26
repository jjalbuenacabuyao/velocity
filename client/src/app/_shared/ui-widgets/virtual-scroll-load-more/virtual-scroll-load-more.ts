import { Directive, effect, inject, input, output } from '@angular/core';
import { ListRange } from '@angular/cdk/collections';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CdkVirtualScrollViewport } from '@angular/cdk/scrolling';

const BUFFER = 15;

@Directive({
  selector: 'cdk-virtual-scroll-viewport[velVirtualScrollLoadMore]',
})
export class VirtualScrollLoadMore {
  readonly totalCount = input.required<number>();
  readonly hasNextPage = input.required<boolean>();
  readonly nearEnd = output<void>();

  private readonly viewport = inject(CdkVirtualScrollViewport, { self: true });
  private latestRange: ListRange = { start: 0, end: 0 };
  private lastEmission = '';

  constructor() {
    this.viewport.renderedRangeStream
      .pipe(takeUntilDestroyed())
      .subscribe((range) => {
        this.latestRange = range;
        this.emitWhenNearEnd();
      });

    effect(() => {
      this.totalCount();
      this.hasNextPage();
      this.emitWhenNearEnd();
    });
  }

  private emitWhenNearEnd() {
    const totalCount = this.totalCount();
    if (!this.hasNextPage()) {
      this.lastEmission = '';
      return;
    }

    const emission = `${totalCount}:${this.latestRange.end}`;
    if (
      this.latestRange.end >= totalCount - BUFFER &&
      emission !== this.lastEmission
    ) {
      this.lastEmission = emission;
      this.nearEnd.emit();
    }
  }
}
