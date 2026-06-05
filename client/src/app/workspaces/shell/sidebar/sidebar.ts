import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideChevronsUpDown, lucideCommand } from '@ng-icons/lucide';
import { HlmSidebarImports } from '@spartan-ng/helm/sidebar';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { Fab } from '../../fab/fab';
import { CurrentUserQuery } from '../../../libs/queries';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { RouterLink } from '@angular/router';
import { Workspace } from '../../../libs/types';

@Component({
  selector: 'vel-sidebar',
  imports: [HlmSidebarImports, NgIcon, HlmDropdownMenuImports, Fab, RouterLink],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.css',
  providers: [provideIcons({ lucideCommand, lucideChevronsUpDown })],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Sidebar {
  private currentUserQuery = inject(CurrentUserQuery);

  readonly workspace = input.required<Workspace>()
  
  readonly workspaceQuery = injectQuery(() => ({
    ...this.currentUserQuery.getMyWorkspaces()
  }));

  readonly workspaces = this.workspaceQuery.data;
}
