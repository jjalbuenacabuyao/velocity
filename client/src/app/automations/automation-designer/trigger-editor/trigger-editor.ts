import { Component, computed, inject } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideCheck, lucideCircleCheck } from '@ng-icons/lucide';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmLabelImports } from '@spartan-ng/helm/label';
import { HlmSelectImports } from '@spartan-ng/helm/select';
import { DateTime } from 'luxon';
import { ScheduleFrequency, TriggerField, TriggerType } from '@_shared/types';
import { nextControlId } from '@_shared/utils/control-id';
import {
  frequencyOptions,
  mayUseTrigger,
  newTrigger,
  runsOn,
  triggerFieldOptions,
  triggerGroups,
} from '../../automation-catalog';
import { injectWorkspaceRefs } from '../../workspace-refs';
import { FlowDraft } from '../flow-draft';
import { triggerSummary } from '../flow-summary';

/** What starts the automation, and the details of that trigger. */
@Component({
  selector: 'vel-trigger-editor',
  imports: [NgIcon, HlmInputImports, HlmLabelImports, HlmSelectImports],
  templateUrl: './trigger-editor.html',
  styleUrl: './trigger-editor.css',
  providers: [provideIcons({ lucideCheck, lucideCircleCheck })],
})
export class TriggerEditor {
  private readonly draft = inject(FlowDraft);
  private readonly lookups = injectWorkspaceRefs();

  /** The one chosen stays, even if the team it is in now has no use for it. */
  protected readonly triggerGroups = computed(() =>
    triggerGroups
      .map(({ group, options }) => ({
        group,
        options: options.filter(
          ({ type }) =>
            type === this.trigger().type ||
            mayUseTrigger(type, this.draft.managesTeam()),
        ),
      }))
      .filter(({ options }) => options.length > 0),
  );
  protected readonly name = nextControlId('trigger-type');
  protected readonly fieldOptions = triggerFieldOptions;
  protected readonly frequencyOptions = frequencyOptions;

  protected readonly trigger = this.draft.trigger;
  protected readonly personal = this.draft.personal;
  protected readonly runsOn = computed(() => runsOn(this.trigger().type));

  protected readonly frequencyLabel = (value: ScheduleFrequency) =>
    frequencyOptions.find((option) => option.value === value)?.label ?? '';

  protected readonly startLocal = computed(() => {
    const start = this.trigger().startAt;

    return start ? DateTime.fromISO(start).toFormat("yyyy-MM-dd'T'HH:mm") : '';
  });

  protected readonly summary = computed(() =>
    triggerSummary(this.trigger(), this.lookups.teamName(this.draft.teamId())),
  );

  setType(type: TriggerType) {
    if (type === this.trigger().type) return;
    this.draft.setTrigger(newTrigger(type));
  }

  isWatched(field: TriggerField) {
    return (this.trigger().fields ?? []).includes(field);
  }

  toggleField(field: TriggerField) {
    const fields = this.trigger().fields ?? [];
    this.draft.setTrigger({
      ...this.trigger(),
      fields: fields.includes(field)
        ? fields.filter((value) => value !== field)
        : [...fields, field],
    });
  }

  setInterval(value: string) {
    const interval = Number.parseInt(value, 10);
    this.draft.setTrigger({
      ...this.trigger(),
      interval: Number.isNaN(interval) ? 0 : interval,
    });
  }

  setFrequency(frequency: ScheduleFrequency | null | undefined) {
    if (!frequency) return;
    this.draft.setTrigger({ ...this.trigger(), frequency });
  }

  setStart(value: string) {
    const start = DateTime.fromISO(value);
    this.draft.setTrigger({
      ...this.trigger(),
      startAt: start.isValid ? start.toUTC().toISO()! : undefined,
    });
  }
}
