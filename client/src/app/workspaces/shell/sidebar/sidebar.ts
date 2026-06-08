import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideBox,
  lucideChevronRight,
  lucideChevronsUpDown,
  lucideCommand,
  lucideEllipsis,
  lucideLayers2,
  lucideOrbit,
  lucidePlus,
} from '@ng-icons/lucide';
import { HlmSidebarImports } from '@spartan-ng/helm/sidebar';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { Fab } from '../../fab/fab';
import { CurrentUserQuery } from '../../../libs/queries';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { ActivatedRoute, RouterLink, RouterLinkActive } from '@angular/router';
import { Workspace } from '../../../libs/types';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { NewTeamDialog } from '../../new-team-dialog/new-team-dialog';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { HlmCollapsibleImports } from '@spartan-ng/helm/collapsible';

@Component({
  selector: 'vel-sidebar',
  imports: [
    HlmSidebarImports,
    NgIcon,
    HlmDropdownMenuImports,
    Fab,
    RouterLink,
    HlmButtonImports,
    NewTeamDialog,
    HlmTooltipImports,
    HlmCollapsibleImports,
    RouterLinkActive,
  ],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.css',
  providers: [
    provideIcons({
      lucideCommand,
      lucideChevronsUpDown,
      lucidePlus,
      lucideChevronRight,
      lucideLayers2,
      lucideBox,
      lucideEllipsis,
    }),
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Sidebar {
  private activatedRoute = inject(ActivatedRoute);
  private currentUserQuery = inject(CurrentUserQuery);

  readonly workspace = input.required<Workspace>();

  readonly workspaceQuery = injectQuery(() => ({
    ...this.currentUserQuery.getMyWorkspaces(),
  }));
  readonly workspaces = this.workspaceQuery.data;

  private readonly workspaceId = this.activatedRoute.snapshot.paramMap.get('workspaceId');
  readonly teamsQuery = injectQuery(() => ({
    ...this.currentUserQuery.getMyTeams(this.workspaceId!),
  }));
  readonly teams = this.teamsQuery.data;

  readonly teamLinks = [
    {
      label: 'Issues',
      icon: lucideLayers2,
    },
    {
      label: 'Sprints',
      icon: lucideOrbit,
    },
    {
      label: 'Projects',
      icon: lucideBox,
    },
  ];
}
