import { Component, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideChartGantt, lucideList } from '@ng-icons/lucide';

/** Switches between the list of projects and their roadmap. */
@Component({
  selector: 'vel-projects-view-switch',
  imports: [NgIcon, RouterLink, RouterLinkActive],
  template: `
    <nav aria-label="Projects view" class="flex rounded-md border p-0.5">
      @for (view of views; track view.label) {
        <a
          class="flex h-7.5 items-center gap-1.5 rounded-sm px-2.5 text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-[current=page]:bg-muted aria-[current=page]:text-foreground"
          routerLinkActive
          ariaCurrentWhenActive="page"
          [routerLinkActiveOptions]="{ exact: true }"
          [routerLink]="['/workspaces', workspaceId(), ...view.path]"
        >
          <ng-icon [svg]="view.icon" />
          <span class="max-sm:sr-only">{{ view.label }}</span>
        </a>
      }
    </nav>
  `,
  host: { class: 'shrink-0' },
})
export class ProjectsViewSwitch {
  readonly workspaceId = input.required<string>();

  protected readonly views = [
    { label: 'List', icon: lucideList, path: ['projects'] },
    {
      label: 'Roadmap',
      icon: lucideChartGantt,
      path: ['projects', 'roadmap'],
    },
  ];
}
