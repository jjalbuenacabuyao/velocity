import { Directive, input, output } from '@angular/core';

/**
 * A tiny pointer-driven column resize handle. Place on a thin element at a
 * header cell's trailing edge. Emits `resized` live while dragging (for
 * immediate feedback) and `resizeEnd` on release (to persist).
 */
@Directive({
  selector: '[velColumnResize]',
  host: {
    class: 'touch-none cursor-col-resize select-none',
    '(pointerdown)': 'onPointerDown($event)',
  },
})
export class ColumnResize {
  readonly width = input.required<number>();
  readonly minWidth = input<number>(64);

  readonly resized = output<number>();
  readonly resizeEnd = output<number>();

  private startX = 0;
  private startWidth = 0;

  onPointerDown(event: PointerEvent) {
    event.preventDefault();
    event.stopPropagation();

    this.startX = event.clientX;
    this.startWidth = this.width();

    const handle = event.target as HTMLElement;
    handle.setPointerCapture(event.pointerId);

    const onMove = (moveEvent: PointerEvent) => {
      this.resized.emit(this.nextWidth(moveEvent.clientX));
    };

    const onUp = (upEvent: PointerEvent) => {
      handle.releasePointerCapture(event.pointerId);
      handle.removeEventListener('pointermove', onMove);
      handle.removeEventListener('pointerup', onUp);
      this.resizeEnd.emit(this.nextWidth(upEvent.clientX));
    };

    handle.addEventListener('pointermove', onMove);
    handle.addEventListener('pointerup', onUp);
  }

  private nextWidth(clientX: number) {
    return Math.max(this.minWidth(), this.startWidth + (clientX - this.startX));
  }
}
