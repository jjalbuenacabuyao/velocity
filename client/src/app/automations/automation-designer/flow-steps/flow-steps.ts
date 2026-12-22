import { Component, computed, inject, input } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideCheck, lucideX } from '@ng-icons/lucide';
import { AutomationStep } from '@_shared/types';
import { AddStepMenu } from '../add-step-menu/add-step-menu';
import { FlowDraft, StepPlace } from '../flow-draft';
import { StepCard } from '../step-card/step-card';

/**
 * A list of steps joined by arrows, each joint a place to insert another. A
 * condition splits into its two branches, which are lists of their own.
 */
@Component({
  selector: 'vel-flow-steps',
  imports: [NgIcon, AddStepMenu, StepCard],
  templateUrl: './flow-steps.html',
  styleUrl: './flow-steps.css',
  providers: [provideIcons({ lucideCheck, lucideX })],
})
export class FlowSteps {
  protected readonly draft = inject(FlowDraft);

  readonly steps = input.required<AutomationStep[]>();
  readonly place = input.required<StepPlace>();

  protected readonly branches = ['yes', 'no'] as const;
  protected readonly nested = computed(() => this.place().parentId !== null);

  protected branchPlace(step: AutomationStep, branch: 'yes' | 'no'): StepPlace {
    return { parentId: step.id, branch };
  }

  /** In a run, the branch the condition didn't take is marked so. */
  protected taken(step: AutomationStep, branch: 'yes' | 'no') {
    if (this.draft.mode() !== 'run') return true;

    return this.draft.results().get(step.id)?.branch === branch;
  }
}
