import {
  Component,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
} from '@angular/core';
import { ProjectQuery } from '../../queries';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { HlmComboboxImports } from '@spartan-ng/helm/combobox';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { lucideBox, lucideCircleDashed } from '@ng-icons/lucide';
import { NgIcon } from '@ng-icons/core';
import { Project } from '../../types';
import { FormValueControl } from '@angular/forms/signals';
import { params } from '@signality/core';

@Component({
  selector: 'vel-project-selection',
  imports: [HlmComboboxImports, HlmButtonImports, HlmFieldImports, NgIcon],
  templateUrl: './project-selection.html',
  styleUrl: './project-selection.css',
})
export class ProjectSelection implements FormValueControl<string | null> {
  readonly projectId = input<string | null>(null);
  readonly plain = input(false);
  readonly block = input(false);

  private projectQueryService = inject(ProjectQuery);

  private routeParams = params<{ workspaceId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);

  readonly projectQuery = injectQuery(() => ({
    ...this.projectQueryService.getWorkspaceProjects(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));
  readonly projects = this.projectQuery.data;

  protected readonly noProjectIcon = lucideCircleDashed;
  protected readonly projectIcon = lucideBox;
  readonly selectedProject = signal<Project | null>(null);
  readonly value = model<string | null>(null); // for signal form
  readonly projectIdChanged = output<string | null>();

  private readonly setDefaultProject = effect(() => {
    const projectId = this.projectId();
    if (!projectId) {
      this.selectedProject.set(null);
      this.value.set(null);
      return;
    }

    if (this.projectQuery.isPending()) return;

    const projects = this.projects();
    if (!projects) return;

    const project = projects.find((p) => p.id === projectId);
    if (!project || untracked(this.selectedProject)?.id === project.id) return;

    this.selectedProject.set(project);
    this.value.set(project.id);
  });

  selectProject(project: Project | null | undefined) {
    const selectedProjectId = project?.id ?? null;
    const selectedProject = project ?? null;

    this.selectedProject.set(selectedProject);
    this.value.set(selectedProjectId);
    this.projectIdChanged.emit(selectedProjectId);
  }
}
