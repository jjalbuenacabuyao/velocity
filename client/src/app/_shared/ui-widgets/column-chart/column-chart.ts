import { Component, computed, input, signal } from '@angular/core';
import { chartTicks } from '@_shared/utils/chart-ticks';
import {
  ChartFigure,
  ChartFrame,
  ChartMark,
} from '@_shared/ui-widgets/chart-frame/chart-frame';

export type ColumnSeries = { label: string; mark: ChartMark };

export type ChartColumn = {
  id: string;
  /** Under the column. */
  label: string;
  title: string;
  /** One for each series, or null where there is nothing to draw. */
  values: (number | null)[];
  /** One for each series, then one for each of `details`. */
  texts: string[];
  link?: string[];
};

@Component({
  selector: 'vel-column-chart',
  imports: [ChartFrame],
  templateUrl: './column-chart.html',
  host: { class: 'block' },
})
export class ColumnChart {
  readonly name = input.required<string>();
  readonly columnLabel = input.required<string>();
  readonly series = input.required<ColumnSeries[]>();
  /** Labels of figures that are read out but not drawn. */
  readonly details = input<string[]>([]);
  readonly columns = input.required<ChartColumn[]>();
  readonly tickUnit = input('');

  protected readonly active = signal<number | null>(null);

  protected readonly figures = computed<ChartFigure[]>(() => [
    ...this.series(),
    ...this.details().map((label) => ({ label })),
  ]);
  protected readonly ticks = computed(() =>
    chartTicks(
      Math.max(
        0,
        ...this.columns().flatMap(({ values }) =>
          values.map((value) => value ?? 0),
        ),
      ),
    ),
  );
  protected readonly highest = computed(() => this.ticks().at(-1)!);

  protected readonly readings = computed(() =>
    this.columns().map(({ title, texts, link }, index) => ({
      title,
      link,
      values: texts,
      at: this.middleOf(index),
    })),
  );
  protected readonly axisLabels = computed(() =>
    this.columns().map(({ label }, index) => ({
      text: label,
      at: this.middleOf(index),
    })),
  );

  private middleOf(index: number): number {
    return (index + 0.5) / this.columns().length;
  }
}
