import { Component, computed, output } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { injectManagedTeams } from '@core/permissions/managed-teams';
import {
  automationTemplates,
  mayUseTrigger,
  toneClasses,
  triggerOption,
} from '../automation-catalog';

@Component({
  selector: 'vel-automation-templates',
  imports: [NgIcon],
  templateUrl: './automation-templates.html',
  host: { class: '@container block' },
})
export class AutomationTemplates {
  readonly picked = output<string>();

  private readonly managed = injectManagedTeams();

  protected readonly templates = computed(() => {
    const managesAny = this.managed.teams()?.length !== 0;

    return automationTemplates.filter(({ trigger }) =>
      mayUseTrigger(trigger, managesAny),
    );
  });
  protected readonly toneClasses = toneClasses;
  protected readonly triggerOption = triggerOption;
}
