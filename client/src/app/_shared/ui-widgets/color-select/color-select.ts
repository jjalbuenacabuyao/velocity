import { ChangeDetectionStrategy, Component, model } from '@angular/core';
import { FormValueControl } from '@angular/forms/signals';
import { COLORS, colorMapping } from '@_shared/utils';

let nextId = 0;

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
  protected readonly groupName = `vel-color-select-${nextId++}`;

  readonly value = model<string>('gray');

  selectColor(color: string) {
    this.value.set(color);
  }
}
