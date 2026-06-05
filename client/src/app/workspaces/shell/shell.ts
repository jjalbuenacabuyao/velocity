import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Sidebar } from './sidebar/sidebar';
import { Header } from './header/header';
import { HlmSidebarImports } from '@spartan-ng/helm/sidebar';
import { ActivatedRoute, RouterOutlet } from '@angular/router';
import { WorkspaceQuery } from '../../libs/queries';
import { injectQuery } from '@tanstack/angular-query-experimental';

@Component({
  selector: 'vel-shell',
  imports: [Sidebar, Header, HlmSidebarImports, RouterOutlet],
  templateUrl: './shell.html',
  styleUrl: './shell.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Shell {
  private activatedRoute = inject(ActivatedRoute);
  private workspaceQueryService = inject(WorkspaceQuery);

  private readonly workspaceId = this.activatedRoute.snapshot.paramMap.get('workspaceId');

  readonly workspaceQuery = injectQuery(() => ({
    ...this.workspaceQueryService.getById(this.workspaceId!),
  }));
  readonly workspace = this.workspaceQuery.data;
}
