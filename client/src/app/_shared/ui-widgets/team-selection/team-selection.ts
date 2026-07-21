import {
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
import { injectQuery } from '@tanstack/angular-query-experimental';
import { FormValueControl } from '@angular/forms/signals';
import { Team } from '@_shared/types';
import { params } from '@signality/core';

@Component({
  selector: 'vel-team-selection',
  imports: [HlmComboboxImports, HlmButtonImports, HlmFieldImports, NgIcon],
  templateUrl: './team-selection.html',
  styleUrl: './team-selection.css',
})
export class TeamSelection implements FormValueControl<string> {
  private currentUserQuery = inject(CurrentUserQuery);

  protected readonly teamIcon = lucideUsers;
  readonly initialTeamId = input<string | null>(null);
  // When provided, use this list instead of fetching the user's teams — lets
  // callers constrain the picker (e.g. the sidebar "+" to creatable teams).
  readonly teams = input<Team[] | null>(null);
  readonly align = input<'start' | 'end'>('end');
  private routeParams = params<{ workspaceId: string; teamId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);
  private readonly teamId = computed(() => this.routeParams().teamId);

  readonly teamQuery = injectQuery(() => ({
    ...this.currentUserQuery.getMyTeams(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined && this.teams() == null,
  }));
  private readonly fetchedTeams = this.teamQuery.data;
  protected readonly teamOptions = computed(
    () => this.teams() ?? this.fetchedTeams(),
  );

  readonly selectedTeam = linkedSignal<Team | null>(() => {
    const teams = this.teamOptions();
    if (this.teams() == null && this.teamQuery.isPending()) return null;
    if (!teams) return null;

    const seedId = this.initialTeamId() ?? this.teamId();
    if (seedId) {
      const team = teams.find((t) => t.id === seedId) ?? null;
      return team;
    } else {
      const firstTeam = teams[0];
      return firstTeam;
    }
  });
  readonly value = model<string>(''); // for signal form
  readonly teamIdChanged = output<string>();

  private emitTeamId = effect(() => {
    const selectedTeam = this.selectedTeam();
    if (!selectedTeam) return;
    this.value.update(() => selectedTeam.id);
    this.teamIdChanged.emit(selectedTeam.id);
  });
}
