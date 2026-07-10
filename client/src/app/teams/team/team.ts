import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { params } from '@signality/core';
import { CurrentUserQuery } from '../../libs/queries';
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
  private readonly currentUserQuery = inject(CurrentUserQuery);

  private readonly routeParams = params<{
    workspaceId: string;
    teamId: string;
  }>();
  readonly workspaceId = computed(() => this.routeParams().workspaceId);
  readonly teamId = computed(() => this.routeParams().teamId);

  readonly teamsQuery = injectQuery(() => ({
    ...this.currentUserQuery.getMyTeams(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));

  readonly teamExists = computed(() =>
    this.teamsQuery.data()?.some((team) => team.id === this.teamId()),
  );
}
