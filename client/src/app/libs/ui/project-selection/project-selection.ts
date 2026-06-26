import { Component, effect, inject, model, output, signal } from '@angular/core';
import { ProjectQuery } from '../../queries';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { HlmComboboxImports } from '@spartan-ng/helm/combobox';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { lucideBox, lucideCircleDashed } from '@ng-icons/lucide';
import { NgIcon } from '@ng-icons/core';
import { Project } from '../../types';
import { FormValueControl } from '@angular/forms/signals';
import { RouteParams } from '../../store';

@Component({
  selector: 'vel-project-selection',
  imports: [HlmComboboxImports, HlmButtonImports, HlmFieldImports, NgIcon],
  templateUrl: './project-selection.html',
  styleUrl: './project-selection.css',
})
export class ProjectSelection implements FormValueControl<string | null> {
  private routeParams = inject(RouteParams);
  private projectQueryService = inject(ProjectQuery);

  private readonly workspaceId = this.routeParams.workspaceId;

  readonly projectQuery = injectQuery(() => ({
    ...this.projectQueryService.getWorkspaceProjects(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== null,
  }));
  readonly projects = this.projectQuery.data;

  protected readonly noProjectIcon = lucideCircleDashed;
  protected readonly projectIcon = lucideBox;
  readonly selectedProject = signal<Project | null>(null);
  readonly value = model<string | null>(null); // for signal form
  readonly projectIdChanged = output<string | null>();

  private emitProjectId = effect(() => {
    const selectedProjectId = this.selectedProject() ? this.selectedProject()!.id : null;
    this.value.update(() => selectedProjectId);
    this.projectIdChanged.emit(selectedProjectId);
  });
}
