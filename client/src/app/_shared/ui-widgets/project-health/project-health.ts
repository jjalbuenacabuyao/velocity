import { Component, computed, input } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { ProjectHealth } from '@_shared/types';
import { projectHealthMeta } from '@_shared/utils/project-health';

@Component({
  selector: 'vel-project-health',
  imports: [NgIcon],
  template: `
    <ng-icon
      class="shrink-0 text-sm"
      [class]="meta().colorClass"
      [svg]="meta().icon"
    />
    <span class="truncate text-xs">{{ meta().label }}</span>
  `,
  host: { class: 'inline-flex min-w-0 items-center gap-1.5 align-middle' },
})
export class ProjectHealthBadge {
  readonly health = input.required<ProjectHealth>();

  protected readonly meta = computed(() => projectHealthMeta[this.health()]);
}
