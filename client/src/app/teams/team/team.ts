import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { params } from '@signality/core';
import { TeamQuery } from '../../libs/queries';
import { NotFound } from '../../not-found/not-found';

@Component({
  selector: 'vel-team',
  imports: [RouterOutlet, NotFound],
  templateUrl: './team.html',
  styleUrl: './team.css',
  host: {
    class: 'block h-full',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Team {
  private readonly teamQueryService = inject(TeamQuery);

  private readonly routeParams = params<{
    workspaceId: string;
    teamId: string;
  }>();
  readonly workspaceId = computed(() => this.routeParams().workspaceId);
  readonly teamId = computed(() => this.routeParams().teamId);

  // The endpoint 404s a team that is missing or in another workspace, so a
  // successful fetch is the existence check.
  readonly teamQuery = injectQuery(() => ({
    ...this.teamQueryService.getTeamById(
      this.workspaceId() ?? '',
      this.teamId() ?? '',
    ),
    enabled: this.workspaceId() !== undefined && this.teamId() !== undefined,
    retry: false,
  }));

  readonly teamExists = computed(() => this.teamQuery.data() !== undefined);
}
