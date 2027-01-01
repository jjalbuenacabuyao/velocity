import {
  booleanAttribute,
  Component,
  computed,
  ElementRef,
  input,
  model,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { elementSize } from '@signality/core/elements';
import { HlmTableImports } from '@spartan-ng/helm/table';

export type ChartMark = 'strong' | 'soft' | 'line' | 'dashed';

/** A figure each reading has. One with a mark is also drawn. */
export type ChartFigure = { label: string; mark?: ChartMark };

export type ChartReading = {
  title: string;
  /** From 0, the left edge, to 1. */
  at: number;
  /** One for each figure. */
  values: string[];
  link?: string[];
};

export type ChartAxisLabel = { text: string; at: number };

const LABEL_MIN_PX = 64;

/**
 * The axes of a chart, whose marks are its content. It reads out the figures at
 * the pointer or the arrow keys, and lists them all in a table.
 */
@Component({
  selector: 'vel-chart-frame',
  imports: [RouterLink, HlmTableImports],
  templateUrl: './chart-frame.html',
  host: { class: 'relative block' },
})
export class ChartFrame {
  readonly name = input.required<string>();
  /** What the readings are of, such as "Week". */
  readonly readingLabel = input.required<string>();
  readonly figures = input.required<ChartFigure[]>();
  readonly readings = input.required<ChartReading[]>();
  readonly axisLabels = input.required<ChartAxisLabel[]>();
  readonly ticks = input.required<number[]>();
  readonly tickUnit = input('');
  readonly showsCrosshair = input(false, { transform: booleanAttribute });

  readonly active = model<number | null>(null);

  private readonly plot = viewChild<ElementRef<HTMLElement>>('plot');
  private readonly plotSize = elementSize(this.plot);

  protected readonly legend = computed(() => {
    const drawn = this.figures().filter(({ mark }) => mark);
    return drawn.length > 1 ? drawn : [];
  });
  protected readonly highest = computed(() => this.ticks().at(-1) || 1);
  protected readonly reading = computed(() => {
    const active = this.active();
    return active === null ? undefined : this.readings()[active];
  });

  private readonly labelStep = computed(() => {
    const width = this.plotSize().width || 600;
    return Math.max(
      1,
      Math.ceil((this.axisLabels().length * LABEL_MIN_PX) / width),
    );
  });
  // Counted from the last, which is the one people look for.
  protected readonly shownLabels = computed(() => {
    const labels = this.axisLabels();
    return labels.filter(
      (_, index) => (labels.length - 1 - index) % this.labelStep() === 0,
    );
  });
  protected readonly labelWidth = computed(
    () => (100 * this.labelStep()) / Math.max(1, this.axisLabels().length),
  );

  protected point(event: PointerEvent) {
    const { left, width } = (
      event.currentTarget as HTMLElement
    ).getBoundingClientRect();
    const at = (event.clientX - left) / width;
    const distances = this.readings().map((reading) =>
      Math.abs(reading.at - at),
    );
    this.active.set(
      distances.length ? distances.indexOf(Math.min(...distances)) : null,
    );
  }

  // A finger that lifts has left too, before anyone could read the figures.
  protected leave(event: PointerEvent) {
    if (event.pointerType === 'mouse') this.active.set(null);
  }

  protected focus(event: FocusEvent) {
    const plot = event.currentTarget as HTMLElement;
    if (this.active() === null && plot.matches(':focus-visible')) {
      this.active.set(this.readings().length - 1);
    }
  }

  protected press(event: KeyboardEvent) {
    const last = this.readings().length - 1;
    const active = this.active() ?? last;
    const next: Record<string, number | null> = {
      ArrowLeft: Math.max(0, active - 1),
      ArrowRight: Math.min(last, active + 1),
      Home: 0,
      End: last,
      Escape: null,
    };
    if (!(event.key in next) || last < 0) return;
    if (event.key === 'Escape' && this.active() === null) return;

    event.preventDefault();
    event.stopPropagation();
    this.active.set(next[event.key]);
  }
}
