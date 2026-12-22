import { Component, computed, inject, input } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucidePlus, lucideTrash2 } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmSelectImports } from '@spartan-ng/helm/select';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { AssigneeSelection } from '@_shared/ui-widgets/assignee-selection/assignee-selection';
import { PriorityLevelSelection } from '@_shared/ui-widgets/priority-level-selection/priority-level-selection';
import { StatusSelection } from '@_shared/ui-widgets/status-selection/status-selection';
import {
  AutomationStep,
  ConditionRule,
  RuleField,
  RuleOperator,
} from '@_shared/types';
import {
  operatorLabels,
  ruleField,
  ruleFieldsFor,
  takesValue,
} from '../../automation-catalog';
import { injectWorkspaceRefs } from '../../workspace-refs';
import { FlowDraft } from '../flow-draft';

/** A condition's rules: each a field, a test, and what it is tested against. */
@Component({
  selector: 'vel-condition-editor',
  imports: [
    NgIcon,
    HlmButtonImports,
    HlmInputImports,
    HlmSelectImports,
    HlmTooltipImports,
    AssigneeSelection,
    PriorityLevelSelection,
    StatusSelection,
  ],
  templateUrl: './condition-editor.html',
  styleUrl: './condition-editor.css',
  providers: [provideIcons({ lucidePlus, lucideTrash2 })],
})
export class ConditionEditor {
  private readonly draft = inject(FlowDraft);
  protected readonly lookups = injectWorkspaceRefs();

  readonly step = input.required<AutomationStep>();

  protected readonly id = computed(() => `step-${this.step().id}`);
  protected readonly rules = computed(() => this.step().rules ?? []);
  protected readonly fields = computed(() =>
    ruleFieldsFor(this.draft.trigger().type),
  );

  protected readonly ruleField = ruleField;
  protected readonly takesValue = takesValue;
  protected readonly operatorLabel = (operator: RuleOperator) =>
    operatorLabels[operator];
  protected readonly fieldLabel = (field: RuleField) => ruleField(field).label;
  protected readonly matchLabel = (match: 'all' | 'any') =>
    match === 'all' ? 'All' : 'Any';
  protected readonly tagLabel = (id: string) => this.lookups.tagName(id) ?? '';

  setMatch(match: 'all' | 'any' | null | undefined) {
    if (!match) return;
    this.draft.update(this.step().id, { match });
  }

  private setRules(rules: ConditionRule[]) {
    this.draft.update(this.step().id, { rules });
  }

  updateRule(index: number, patch: Partial<ConditionRule>) {
    this.setRules(
      this.rules().map((rule, i) =>
        i === index ? { ...rule, ...patch } : rule,
      ),
    );
  }

  /** A new field starts with its first test and a sensible value. */
  setField(index: number, field: RuleField | null | undefined) {
    if (!field) return;
    const option = ruleField(field);
    const operator = option.operators[0];
    this.updateRule(index, {
      field,
      operator,
      value: this.defaultValue(field, operator),
    });
  }

  setOperator(index: number, operator: RuleOperator | null | undefined) {
    if (!operator) return;
    const rule = this.rules()[index];
    const value = takesValue(operator)
      ? (rule.value ?? this.defaultValue(rule.field, operator))
      : null;
    this.updateRule(index, { operator, value });
  }

  addRule() {
    const field = this.fields().some((option) => option.field === 'priority')
      ? 'priority'
      : this.fields()[0].field;
    const operator = ruleField(field).operators[0];
    this.setRules([
      ...this.rules(),
      { field, operator, value: this.defaultValue(field, operator) },
    ]);
  }

  removeRule(index: number) {
    this.setRules(this.rules().filter((_, i) => i !== index));
  }

  private defaultValue(field: RuleField, operator: RuleOperator) {
    if (!takesValue(operator)) return null;

    const refs = this.draft.refs();
    switch (ruleField(field).value) {
      case 'status':
        return refs.statuses[0]?.id ?? null;
      case 'priority':
        return refs.priorityLevels[0]?.id ?? null;
      case 'tag':
        return this.lookups.tags()[0]?.id ?? null;
      default:
        return null;
    }
  }
}
