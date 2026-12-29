import { Component, input, output } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideArrowLeftToLine,
  lucideArrowRightToLine,
} from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';

@Component({
  selector: 'vel-planning-panel-header',
  imports: [HlmButtonImports, NgIcon],
  templateUrl: './planning-panel-header.html',
  viewProviders: [
    provideIcons({ lucideArrowLeftToLine, lucideArrowRightToLine }),
  ],
  host: { class: 'block shrink-0' },
})
export class PlanningPanelHeader {
  readonly title = input.required<string>();
  readonly count = input.required<number>();
  readonly selectedCount = input.required<number>();
  readonly destination = input.required<string>();
  readonly icon = input.required<
    'lucideArrowLeftToLine' | 'lucideArrowRightToLine'
  >();

  readonly moved = output();
  readonly cleared = output();
}
