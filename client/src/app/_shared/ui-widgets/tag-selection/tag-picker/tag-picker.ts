import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import { HlmComboboxImports } from '@spartan-ng/helm/combobox';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import type { ClassValue } from 'clsx';
import { Tag } from '@_shared/types';
import { colorMapping } from '@_shared/utils';
import { nextControlId } from '@_shared/utils/control-id';

@Component({
  selector: 'vel-tag-picker',
  imports: [HlmComboboxImports, HlmTooltipImports],
  templateUrl: './tag-picker.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TagPicker {
  protected readonly controlId = nextControlId('tag-picker');

  readonly tags = input<Tag[]>([]);
  readonly selected = input<Tag[]>([]);
  readonly align = input<'start' | 'end'>('end');
  readonly triggerClass = input<ClassValue>('');
  readonly variant = input<'outline' | 'ghost'>('ghost');
  readonly iconOnly = input(false);
  readonly tooltip = input<string | null>(null);

  readonly valueChange = output<Tag[]>();
  readonly closed = output<void>();

  protected readonly colorClass = colorMapping;
}
