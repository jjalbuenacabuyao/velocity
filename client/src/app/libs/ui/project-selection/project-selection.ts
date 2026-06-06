import { Component, inject, signal } from '@angular/core';
import { ProjectQuery } from '../../queries';
import { ActivatedRoute } from '@angular/router';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { HlmComboboxImports } from '@spartan-ng/helm/combobox';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { lucideBox, lucideCircleDashed } from '@ng-icons/lucide';
import { NgIcon } from '@ng-icons/core';
import { Project } from '../../types';

@Component({
  selector: 'vel-project-selection',
  imports: [HlmComboboxImports, HlmButtonImports, HlmFieldImports, NgIcon],
  templateUrl: './project-selection.html',
  styleUrl: './project-selection.css',
})
export class ProjectSelection {
  private activatedRoute = inject(ActivatedRoute);
  private projectQueryService = inject(ProjectQuery);

  private readonly workspaceId = this.activatedRoute.snapshot.paramMap.get('workspaceId');

  protected readonly noProjectIcon = lucideCircleDashed;
  protected readonly projectIcon = lucideBox;
  readonly selectedProject = signal<Project | null>(null);

  readonly projectQuery = injectQuery(() => ({
    ...this.projectQueryService.getWorkspaceProjects(this.workspaceId!),
  }));
  readonly projects = this.projectQuery.data;
}
