import { Component, computed, inject, input } from '@angular/core';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmLabelImports } from '@spartan-ng/helm/label';
import { HlmSelectImports } from '@spartan-ng/helm/select';
import { HlmSwitchImports } from '@spartan-ng/helm/switch';
import { AssigneeSelection } from '@_shared/ui-widgets/assignee-selection/assignee-selection';
import { PriorityLevelSelection } from '@_shared/ui-widgets/priority-level-selection/priority-level-selection';
import { SprintSelection } from '@_shared/ui-widgets/sprint-selection/sprint-selection';
import { SprintStatusSelection } from '@_shared/ui-widgets/sprint-status-selection/sprint-status-selection';
import { StatusSelection } from '@_shared/ui-widgets/status-selection/status-selection';
import { TagSelection } from '@_shared/ui-widgets/tag-selection/tag-selection';
import { AssignTo, AutomationStep, SprintTarget } from '@_shared/types';
import {
  runsOn,
  sprintTargetLabels,
  sprintTargetsFor,
} from '../../automation-catalog';
import { DynamicText } from '../dynamic-text/dynamic-text';
import { FlowDraft } from '../flow-draft';

const assignOptions: { value: AssignTo; label: string }[] = [
  { value: 'creator', label: 'Whoever created the issue' },
  { value: 'triggeredBy', label: 'Whoever triggered the automation' },
  { value: 'user', label: 'A particular person' },
  { value: 'nobody', label: 'Nobody — unassign it' },
];

/** The parameters of an action, which change the draft as they are edited. */
@Component({
  selector: 'vel-action-editor',
  imports: [
    HlmInputImports,
    HlmLabelImports,
    HlmSelectImports,
    HlmSwitchImports,
    AssigneeSelection,
    PriorityLevelSelection,
    SprintSelection,
    SprintStatusSelection,
    StatusSelection,
    TagSelection,
    DynamicText,
  ],
  templateUrl: './action-editor.html',
  styleUrl: './action-editor.css',
})
export class ActionEditor {
  protected readonly draft = inject(FlowDraft);

  readonly step = input.required<AutomationStep>();

  protected readonly assignOptions = assignOptions;
  protected readonly on = computed(() => runsOn(this.draft.trigger().type));
  protected readonly id = computed(() => `step-${this.step().id}`);

  /** Where the step sends issues. A new issue may go in no sprint at all. */
  protected readonly sprintTargets = computed<SprintTarget[]>(() => {
    const kind = this.step().kind;
    if (kind === 'createIssue') {
      return ['none', ...sprintTargetsFor(kind, this.on())];
    }

    return kind === 'moveToSprint' || kind === 'moveUnfinished'
      ? sprintTargetsFor(kind, this.on())
      : [];
  });

  protected readonly assignLabel = (value: AssignTo) =>
    assignOptions.find((option) => option.value === value)?.label ?? '';
  protected readonly sprintTargetLabel = (value: SprintTarget) =>
    sprintTargetLabels[value];

  update(patch: Partial<AutomationStep>) {
    this.draft.update(this.step().id, patch);
  }

  setAssignTo(assignTo: AssignTo | null | undefined) {
    if (assignTo) this.update({ assignTo });
  }

  setDays(value: string) {
    const days = Number.parseInt(value, 10);
    this.update({ days: Number.isNaN(days) ? 0 : days });
  }

  setSprintTo(target: SprintTarget | null | undefined) {
    if (!target) return;
    const none = this.step().kind === 'createIssue' && target === 'none';
    this.update({
      sprintTo: none ? '' : target,
      sprintId: target === 'chosen' ? (this.step().sprintId ?? null) : null,
    });
  }

  setNumber(field: 'startIn' | 'length', value: string) {
    const number = Number.parseInt(value, 10);
    this.update({ [field]: Number.isNaN(number) ? 0 : number });
  }
}
