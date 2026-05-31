import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideChevronsUpDown, lucideCommand } from '@ng-icons/lucide';
import { HlmSidebarImports } from '@spartan-ng/helm/sidebar';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { Fab } from '../../fab/fab';
import { CurrentUserQuery } from '../../../libs/queries';
import { injectQuery } from '@tanstack/angular-query-experimental';

@Component({
  selector: 'vel-sidebar',
  imports: [HlmSidebarImports, NgIcon, HlmDropdownMenuImports, Fab],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.css',
  providers: [provideIcons({ lucideCommand, lucideChevronsUpDown })],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Sidebar {
  private readonly currentUserQuery = inject(CurrentUserQuery);

  readonly workspaceQuery = injectQuery(() => ({
    ...this.currentUserQuery.getMyWorkspaces()
  }));

  readonly workspaces = this.workspaceQuery.data;
}
