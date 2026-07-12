import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import { HlmComboboxImports } from '@spartan-ng/helm/combobox';
import type { ClassValue } from 'clsx';
import { Tag } from '../../../types';
import { colorMapping } from '../../../utils';

// One controlled multi-select tag popover. `vel-tag-selection` renders one of
// these per chip (plus the overflow / add triggers), all sharing the same
// `selected` set so toggling in any picker updates them together.
@Component({
  selector: 'vel-tag-picker',
  imports: [HlmComboboxImports],
  templateUrl: './tag-picker.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TagPicker {
  readonly tags = input<Tag[]>([]);
  readonly selected = input<Tag[]>([]);
  readonly align = input<'start' | 'end'>('start');
  readonly triggerClass = input<ClassValue>('');
  readonly variant = input<'outline' | 'ghost'>('ghost');
  readonly iconOnly = input(false);

  readonly valueChange = output<Tag[]>();
  readonly closed = output<void>();

  protected readonly colorClass = colorMapping;
}
