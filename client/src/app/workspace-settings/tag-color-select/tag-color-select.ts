import { ChangeDetectionStrategy, Component, model } from '@angular/core';
import { FormValueControl } from '@angular/forms/signals';
import { TAG_COLORS, tagColorMapping } from '../../libs/utils';

@Component({
  selector: 'vel-tag-color-select',
  imports: [],
  templateUrl: './tag-color-select.html',
  styleUrl: './tag-color-select.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TagColorSelect implements FormValueControl<string> {
  protected readonly colors = TAG_COLORS;
  protected readonly colorClass = tagColorMapping;

  readonly value = model<string>('gray'); // for signal form

  selectColor(color: string) {
    this.value.set(color);
  }
}
