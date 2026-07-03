import { ChangeDetectionStrategy, Component, model } from '@angular/core';
import { FormValueControl } from '@angular/forms/signals';
import { NgIcon } from '@ng-icons/core';
import { priorityLevelIconMapping } from '../../libs/utils';

@Component({
  selector: 'vel-priority-icon-select',
  imports: [NgIcon],
  templateUrl: './priority-icon-select.html',
  styleUrl: './priority-icon-select.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PriorityIconSelect implements FormValueControl<string> {
  protected readonly icons = Object.keys(priorityLevelIconMapping);
  protected readonly iconMapping = priorityLevelIconMapping;

  readonly value = model<string>('chevrons-up-down'); // for signal form

  selectIcon(icon: string) {
    this.value.set(icon);
  }
}
