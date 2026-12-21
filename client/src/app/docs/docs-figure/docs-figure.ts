import { Component, computed, input } from '@angular/core';
import { Screenshot } from '@_shared/ui-widgets/screenshot/screenshot';
import { SHOTS } from '../screens';

/** A screenshot in the documentation, with what to look for under it. */
@Component({
  selector: 'vel-docs-figure',
  imports: [Screenshot],
  templateUrl: './docs-figure.html',
  styleUrl: './docs-figure.css',
})
export class DocsFigure {
  readonly name = input.required<keyof typeof SHOTS>();
  readonly alt = input.required<string>();

  /** A small capture, such as a menu, isn't stretched past its own size. */
  protected readonly width = computed(() => SHOTS[this.name()].width);
}
