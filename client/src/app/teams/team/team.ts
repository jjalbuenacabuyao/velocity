import { Component, computed, inject, input } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { injectQuery } from '@tanstack/angular-query';
import { TeamQuery } from '@core/queries';
import { NotFound } from '../../not-found/not-found';

@Component({
  selector: 'vel-team',
  imports: [RouterOutlet, NotFound],
  templateUrl: './team.html',
  styleUrl: './team.css',
  host: {
    class: 'block h-full',
  },
})
export class Team {
  private readonly teamQueryService = inject(TeamQuery);

  readonly workspaceId = input.required<string>();
  readonly teamId = input.required<string>();

  readonly teamQuery = injectQuery(() => ({
    ...this.teamQueryService.getTeamById(this.workspaceId(), this.teamId()),
    retry: false,
  }));

  readonly teamExists = computed(() => this.teamQuery.data() !== undefined);
}
