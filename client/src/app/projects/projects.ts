import { Component, computed, inject } from '@angular/core';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { ProjectQuery } from '../libs/queries';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { params } from '@signality/core';

@Component({
  selector: 'vel-projects',
  imports: [HlmTableImports],
  templateUrl: './projects.html',
  styleUrl: './projects.css',
})
export class Projects {
  private routeParams = params<{ workspaceId: string }>();
  private projectQueryService = inject(ProjectQuery);

  private readonly workspaceId = computed(() => this.routeParams().workspaceId);

  readonly projectQuery = injectQuery(() => ({
    ...this.projectQueryService.getWorkspaceProjects(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));
  readonly projects = this.projectQuery.data;
}
