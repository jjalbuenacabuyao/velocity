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
import { ProjectQuery } from '@core/queries';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { HlmComboboxImports } from '@spartan-ng/helm/combobox';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { lucideBox, lucideCircleDashed } from '@ng-icons/lucide';
import { NgIcon } from '@ng-icons/core';
import { Project } from '@_shared/types';
import { FormValueControl } from '@angular/forms/signals';
import { params } from '@signality/core';

import { nextControlId } from '@_shared/utils/control-id';

@Component({
  selector: 'vel-project-selection',
  imports: [
    HlmComboboxImports,
    HlmButtonImports,
    HlmFieldImports,
    HlmTooltipImports,
    NgIcon,
  ],
  templateUrl: './project-selection.html',
  styleUrl: './project-selection.css',
})
export class ProjectSelection implements FormValueControl<string | null> {
  protected readonly controlId = nextControlId('project');

  readonly projectId = input<string | null>(null);
  readonly teamId = input<string | null>(null);
  readonly plain = input(false);
  readonly align = input<'start' | 'end'>('end');
  readonly iconOnly = input(false);
  readonly block = input(false);

  private projectQueryService = inject(ProjectQuery);

  private routeParams = params<{ workspaceId: string; teamId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);
  private readonly effectiveTeamId = computed(
    () => this.teamId() ?? this.routeParams().teamId,
  );

  readonly projectQuery = injectQuery(() => ({
    ...this.projectQueryService.getTeamProjects(
      this.workspaceId() ?? '',
      this.effectiveTeamId() ?? '',
    ),
    enabled:
      this.workspaceId() !== undefined && (this.effectiveTeamId() ?? '') !== '',
  }));
  readonly projects = this.projectQuery.data;

  protected readonly noProjectIcon = lucideCircleDashed;
  protected readonly projectIcon = lucideBox;
  readonly selectedProject = signal<Project | null>(null);
  readonly value = model<string | null>(null);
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

  // A project picked for one team doesn't carry over to another.
  private readonly dropOtherTeamsProject = effect(() => {
    const projects = this.projects();
    const selected = untracked(this.selectedProject);
    if (!projects || !selected) return;
    if (projects.some((project) => project.id === selected.id)) return;

    this.selectedProject.set(null);
    this.value.set(null);
  });

  selectProject(project: Project | null | undefined) {
    const selectedProjectId = project?.id ?? null;
    const selectedProject = project ?? null;

    this.selectedProject.set(selectedProject);
    this.value.set(selectedProjectId);
    this.projectIdChanged.emit(selectedProjectId);
  }
}
