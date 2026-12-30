import { Component, output } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import {
  automationTemplates,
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

  protected readonly templates = automationTemplates;
  protected readonly toneClasses = toneClasses;
  protected readonly triggerOption = triggerOption;
}
