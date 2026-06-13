import { Component, inject } from '@angular/core';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { ProjectQuery } from '../libs/queries';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { RouteParams } from '../libs/store';

@Component({
  selector: 'vel-projects',
  imports: [HlmTableImports],
  templateUrl: './projects.html',
  styleUrl: './projects.css',
})
export class Projects {
  private routeParams = inject(RouteParams);
  private projectQueryService = inject(ProjectQuery);

  private readonly workspaceId = this.routeParams.workspaceId;

  readonly projectQuery = injectQuery(() => ({
    ...this.projectQueryService.getWorkspaceProjects(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== null,
  }));
  readonly projects = this.projectQuery.data;
}
