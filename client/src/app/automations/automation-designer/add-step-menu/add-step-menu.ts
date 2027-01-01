import { Component, computed, inject, input } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucidePlus } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { StepKind } from '@_shared/types';
import {
  mayUseStep,
  runsOn,
  stepFits,
  StepOption,
  stepOptions,
  toneClasses,
} from '../../automation-catalog';
import { FlowDraft, StepPlace } from '../flow-draft';

/** Inserts a step: from the "+" on a connector, or a list's own button. */
@Component({
  selector: 'vel-add-step-menu',
  imports: [
    NgIcon,
    HlmButtonImports,
    HlmDropdownMenuImports,
    HlmTooltipImports,
  ],
  templateUrl: './add-step-menu.html',
  styleUrl: './add-step-menu.css',
  providers: [provideIcons({ lucidePlus })],
})
export class AddStepMenu {
  private readonly draft = inject(FlowDraft);

  readonly place = input.required<StepPlace>();
  readonly index = input.required<number>();
  readonly variant = input<'connector' | 'button'>('connector');
  readonly label = input('New step');

  protected readonly toneClasses = toneClasses;

  protected readonly groups = computed(() => {
    const on = runsOn(this.draft.trigger().type);
    const options = stepOptions.filter(
      (option) =>
        stepFits(option, on) &&
        mayUseStep(option.kind, this.draft.managesTeam()),
    );
    const groups = new Map<string, StepOption[]>();
    for (const option of options) {
      groups.set(option.group, [...(groups.get(option.group) ?? []), option]);
    }

    return [...groups].map(([name, items]) => ({ name, items }));
  });

  add(kind: StepKind) {
    const step = this.draft.insert(this.place(), this.index(), kind);
    // The new card opens; bring it into view once it has rendered.
    requestAnimationFrame(() =>
      document
        .getElementById(`step-${step.id}`)
        ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }),
    );
  }
}
