import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideCalendar } from '@ng-icons/lucide';
import { HlmDatePickerImports } from '@spartan-ng/helm/date-picker';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmLabel } from "@spartan-ng/helm/label";

@Component({
  selector: 'vel-date-selection',
  imports: [HlmDatePickerImports, HlmFieldImports, HlmLabel, NgIcon],
  templateUrl: './date-selection.html',
  styleUrl: './date-selection.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DateSelection {
  readonly label = input.required<string>();

  protected readonly calendarIcon = lucideCalendar;
}
