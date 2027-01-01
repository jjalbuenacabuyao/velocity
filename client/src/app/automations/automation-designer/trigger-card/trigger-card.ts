import { Component, computed, inject } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideTriangleAlert } from '@ng-icons/lucide';
import { triggerOption, toneClasses } from '../../automation-catalog';
import { injectWorkspaceRefs } from '../../workspace-refs';
import { FlowDraft } from '../flow-draft';
import { triggerSummary } from '../flow-summary';

/** The node at the top of the flow: what starts the automation. */
@Component({
  selector: 'vel-trigger-card',
  imports: [NgIcon],
  templateUrl: './trigger-card.html',
  styleUrl: './trigger-card.css',
  providers: [provideIcons({ lucideTriangleAlert })],
})
export class TriggerCard {
  protected readonly draft = inject(FlowDraft);
  private readonly lookups = injectWorkspaceRefs();

  protected readonly option = computed(() =>
    triggerOption(this.draft.trigger().type),
  );
  protected readonly tone = computed(() => toneClasses[this.option().tone]);
  protected readonly selected = computed(
    () => this.draft.selected() === 'trigger',
  );
  protected readonly hasProblem = computed(
    () => !this.draft.readonly() && this.draft.problemStepIds().has('trigger'),
  );
  protected readonly summary = computed(() =>
    triggerSummary(
      this.draft.trigger(),
      this.lookups.teamName(this.draft.teamId()),
      this.draft.personal(),
    ),
  );
}
