import { Component, computed, input, model } from '@angular/core';
import { FormValueControl } from '@angular/forms/signals';
import { NgIcon } from '@ng-icons/core';
import { lucideCircleDashed, lucideMilestone } from '@ng-icons/lucide';
import { HlmComboboxImports } from '@spartan-ng/helm/combobox';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { injectProjectMilestones } from '@core/queries';
import { nextControlId } from '@_shared/utils/control-id';

/** Picks one of the project's milestones. */
@Component({
  selector: 'vel-milestone-selection',
  imports: [HlmComboboxImports, HlmFieldImports, HlmTooltipImports, NgIcon],
  templateUrl: './milestone-selection.html',
})
export class MilestoneSelection implements FormValueControl<string | null> {
  readonly projectId = input.required<string | null>();
  readonly value = model<string | null>(null);
  readonly plain = input(false);
  readonly block = input(false);
  readonly align = input<'start' | 'end'>('end');

  protected readonly controlId = nextControlId('milestone');
  protected readonly icon = lucideMilestone;
  protected readonly noneIcon = lucideCircleDashed;

  protected readonly milestones = injectProjectMilestones(() =>
    this.projectId(),
  );
  protected readonly selected = computed(
    () =>
      this.milestones()?.find((milestone) => milestone.id === this.value()) ??
      null,
  );
}
