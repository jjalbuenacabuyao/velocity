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
import { SprintQuery } from '@core/queries';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { HlmComboboxImports } from '@spartan-ng/helm/combobox';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { lucideCircleDashed, lucideOrbit } from '@ng-icons/lucide';
import { NgIcon } from '@ng-icons/core';
import { Sprint } from '@_shared/types';
import { FormValueControl } from '@angular/forms/signals';
import { params } from '@signality/core';

import { nextControlId } from '@_shared/utils/control-id';

@Component({
  selector: 'vel-sprint-selection',
  imports: [
    HlmComboboxImports,
    HlmButtonImports,
    HlmFieldImports,
    HlmTooltipImports,
    NgIcon,
  ],
  templateUrl: './sprint-selection.html',
  styleUrl: './sprint-selection.css',
})
export class SprintSelection implements FormValueControl<string | null> {
  protected readonly controlId = nextControlId('sprint');

  readonly sprintId = input<string | null>(null);
  readonly teamId = input<string | null>(null);
  readonly plain = input(false);
  readonly align = input<'start' | 'end'>('end');
  readonly iconOnly = input(false);
  readonly block = input(false);

  private sprintQueryService = inject(SprintQuery);

  private routeParams = params<{ workspaceId: string; teamId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);
  private readonly effectiveTeamId = computed(
    () => this.teamId() ?? this.routeParams().teamId,
  );

  readonly sprintQuery = injectQuery(() => ({
    ...this.sprintQueryService.getTeamSprints(
      this.workspaceId() ?? '',
      this.effectiveTeamId() ?? '',
    ),
    enabled:
      this.workspaceId() !== undefined && (this.effectiveTeamId() ?? '') !== '',
  }));
  readonly sprints = this.sprintQuery.data;

  protected readonly noSprintIcon = lucideCircleDashed;
  protected readonly sprintIcon = lucideOrbit;
  readonly selectedSprint = signal<Sprint | null>(null);
  readonly value = model<string | null>(null);
  readonly sprintIdChanged = output<string | null>();

  private readonly setDefaultSprint = effect(() => {
    const sprintId = this.sprintId();
    if (!sprintId) {
      this.selectedSprint.set(null);
      this.value.set(null);
      return;
    }

    if (this.sprintQuery.isPending()) return;

    const sprints = this.sprints();
    if (!sprints) return;

    const sprint = sprints.find((s) => s.id === sprintId);
    if (!sprint || untracked(this.selectedSprint)?.id === sprint.id) return;

    this.selectedSprint.set(sprint);
    this.value.set(sprint.id);
  });

  // A sprint picked for one team doesn't carry over to another.
  private readonly dropOtherTeamsSprint = effect(() => {
    const sprints = this.sprints();
    const selected = untracked(this.selectedSprint);
    if (!sprints || !selected) return;
    if (sprints.some((sprint) => sprint.id === selected.id)) return;

    this.selectedSprint.set(null);
    this.value.set(null);
  });

  selectSprint(sprint: Sprint | null | undefined) {
    const selectedSprintId = sprint?.id ?? null;
    const selectedSprint = sprint ?? null;

    this.selectedSprint.set(selectedSprint);
    this.value.set(selectedSprintId);
    this.sprintIdChanged.emit(selectedSprintId);
  }
}
