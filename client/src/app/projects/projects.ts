import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { ProjectQuery } from '../libs/queries';
import { HlmTableImports } from '@spartan-ng/helm/table';

@Component({
  selector: 'vel-projects',
  imports: [HlmTableImports],
  templateUrl: './projects.html',
  styleUrl: './projects.css',
})
export class Projects {
  private activatedRoute = inject(ActivatedRoute);
  private projectQueryService = inject(ProjectQuery);

  private readonly workspaceId = this.activatedRoute.snapshot.paramMap.get('workspaceId');

  readonly projectQuery = injectQuery(() => ({
    ...this.projectQueryService.getWorkspaceProjects(this.workspaceId!),
  }));
  readonly projects = this.projectQuery.data;
}
