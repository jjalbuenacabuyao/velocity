import { Component, computed, inject, input } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideArrowDown,
  lucideArrowUp,
  lucideCircleCheck,
  lucideCircleDashed,
  lucideCircleMinus,
  lucideCircleX,
  lucideEllipsis,
  lucideTrash2,
  lucideTriangleAlert,
} from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { AutomationStep, RunStatus } from '@_shared/types';
import { stepOption, toneClasses } from '../../automation-catalog';
import { injectWorkspaceRefs } from '../../workspace-refs';
import { FlowDraft } from '../flow-draft';
import { stepSummary } from '../flow-summary';

/** A step as a node of the flow. Choosing it shows its details in the drawer. */
@Component({
  selector: 'vel-step-card',
  imports: [NgIcon, HlmButtonImports, HlmDropdownMenuImports],
  templateUrl: './step-card.html',
  styleUrl: './step-card.css',
  providers: [
    provideIcons({
      lucideArrowDown,
      lucideArrowUp,
      lucideCircleCheck,
      lucideCircleDashed,
      lucideCircleMinus,
      lucideCircleX,
      lucideEllipsis,
      lucideTrash2,
      lucideTriangleAlert,
    }),
  ],
})
export class StepCard {
  protected readonly draft = inject(FlowDraft);
  private readonly lookups = injectWorkspaceRefs();

  readonly step = input.required<AutomationStep>();

  protected readonly option = computed(() => stepOption(this.step().kind));
  protected readonly tone = computed(() => toneClasses[this.option().tone]);
  protected readonly selected = computed(
    () => this.draft.selected() === this.step().id,
  );
  protected readonly hasProblem = computed(
    () =>
      !this.draft.readonly() && this.draft.problemStepIds().has(this.step().id),
  );

  protected readonly isRun = computed(() => this.draft.mode() === 'run');
  protected readonly runStatus = computed<RunStatus | 'notRun'>(
    () => this.draft.results().get(this.step().id)?.status ?? 'notRun',
  );

  protected readonly position = computed(() => {
    const siblings = this.draft.siblingsOf(this.step().id) ?? [];
    const index = siblings.findIndex((step) => step.id === this.step().id);

    return { first: index <= 0, last: index === siblings.length - 1 };
  });

  protected readonly summary = computed(() =>
    stepSummary(this.step(), this.lookups),
  );
}
