import { Component, effect, inject, model, output, signal } from '@angular/core';
import { lucideUsers } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmComboboxImports } from '@spartan-ng/helm/combobox';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { NgIcon } from '@ng-icons/core';
import { TeamQuery } from '../../queries';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { FormValueControl } from '@angular/forms/signals';
import { Team } from '../../types';
import { RouteParams } from '../../store';

@Component({
  selector: 'vel-team-selection',
  imports: [HlmComboboxImports, HlmButtonImports, HlmFieldImports, NgIcon],
  templateUrl: './team-selection.html',
  styleUrl: './team-selection.css',
})
export class TeamSelection implements FormValueControl<string> {
  private routeParams = inject(RouteParams);
  private teamQueryService = inject(TeamQuery);

  protected readonly teamIcon = lucideUsers;
  private readonly workspaceId = this.routeParams.workspaceId;

  readonly teamQuery = injectQuery(() => ({
    ...this.teamQueryService.getWorkspaceTeams(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== null,
  }));
  readonly teams = this.teamQuery.data;

  readonly selectedTeam = signal<Team | null>(null);
  readonly value = model<string>(''); // for signal form
  readonly teamIdChanged = output<string>();

  private setFirstStatusAsDefaultValue = effect(() => {
    const teams = this.teams();
    if (teams && teams.length > 0) {
      const firstTeam = teams[0];
      this.selectedTeam.set(firstTeam);
      this.teamIdChanged.emit(firstTeam.id);
    }
  });

  private emitTeamId = effect(() => {
    const selectedTeam = this.selectedTeam();
    if (!selectedTeam) return;
    this.value.update(() => selectedTeam.id);
    this.teamIdChanged.emit(selectedTeam.id);
  });
}
