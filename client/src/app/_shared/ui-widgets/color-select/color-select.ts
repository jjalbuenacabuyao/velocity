import { ChangeDetectionStrategy, Component, model } from '@angular/core';
import { FormValueControl } from '@angular/forms/signals';
import { COLORS, colorMapping } from '@_shared/utils';

@Component({
  selector: 'vel-color-select',
  imports: [],
  templateUrl: './color-select.html',
  styleUrl: './color-select.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ColorSelect implements FormValueControl<string> {
  protected readonly colors = COLORS;
  protected readonly colorClass = colorMapping;

  readonly value = model<string>('gray'); // for signal form

  selectColor(color: string) {
    this.value.set(color);
  }
}
