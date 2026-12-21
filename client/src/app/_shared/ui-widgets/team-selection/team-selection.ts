import {
  booleanAttribute,
  Component,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  model,
  output,
} from '@angular/core';
import { lucideUsers } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmComboboxImports } from '@spartan-ng/helm/combobox';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { NgIcon } from '@ng-icons/core';
import { CurrentUserQuery } from '@core/queries';
import { injectQuery } from '@tanstack/angular-query';
import { FormValueControl } from '@angular/forms/signals';
import { Team } from '@_shared/types';
import { params } from '@signality/core';
import { Router } from '@angular/router';
import { findRouteParam } from '@_shared/utils';

import { nextControlId } from '@_shared/utils/control-id';
import { injectManagedTeams } from '@core/permissions/managed-teams';

@Component({
  selector: 'vel-team-selection',
  imports: [HlmComboboxImports, HlmButtonImports, HlmFieldImports, NgIcon],
  templateUrl: './team-selection.html',
  styleUrl: './team-selection.css',
})
export class TeamSelection implements FormValueControl<string> {
  protected readonly controlId = nextControlId('team');

  private currentUserQuery = inject(CurrentUserQuery);
  private readonly router = inject(Router);

  protected readonly teamIcon = lucideUsers;
  readonly initialTeamId = input<string | null>(null);
  // Only the teams whose projects and sprints the user may create or change.
  readonly managedOnly = input(false, { transform: booleanAttribute });
  readonly align = input<'start' | 'end'>('end');
  private routeParams = params<{ workspaceId: string; teamId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);
  private readonly teamId = computed(() => this.routeParams().teamId);

  private readonly managedTeams = injectManagedTeams(() => this.managedOnly());

  readonly teamQuery = injectQuery(() => ({
    ...this.currentUserQuery.getMyTeams(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined && !this.managedOnly(),
  }));
  protected readonly teamOptions = computed(() =>
    this.managedOnly() ? this.managedTeams.teams() : this.teamQuery.data(),
  );

  readonly selectedTeam = linkedSignal<Team | null>(() => {
    const teams = this.teamOptions();
    if (!teams) return null;

    const seedId = this.initialTeamId() ?? this.teamId();
    if (seedId) return teams.find((t) => t.id === seedId) ?? null;

    // The + menu sits outside the team routes, so ask which page is open.
    const shownId = findRouteParam(
      this.router.routerState.snapshot.root,
      'teamId',
    );
    return teams.find((t) => t.id === shownId) ?? teams[0] ?? null;
  });
  readonly value = model<string>('');
  readonly teamIdChanged = output<string>();

  private emitTeamId = effect(() => {
    const selectedTeam = this.selectedTeam();
    if (!selectedTeam) return;
    this.value.update(() => selectedTeam.id);
    this.teamIdChanged.emit(selectedTeam.id);
  });
}
