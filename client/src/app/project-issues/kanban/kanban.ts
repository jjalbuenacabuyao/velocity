import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { PriorityLevelQueries, StatusQueries } from '@core/queries';
import { MinimalIssue } from '@core/types';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { Lane } from '../lane/lane';

@Component({
  selector: 'vel-kanban',
  imports: [Lane],
  templateUrl: './kanban.html',
  styleUrl: './kanban.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Kanban {
  private readonly statusQueries = inject(StatusQueries);
  private readonly priorityLevelQueries = inject(PriorityLevelQueries);
  private readonly route = inject(ActivatedRoute);

  readonly issues = input.required<MinimalIssue[]>();

  protected readonly projectId = Number(this.route.snapshot.paramMap.get('projectId'));
  protected readonly workspaceId = Number(this.route.parent?.snapshot.paramMap.get('workspaceId'));

  private readonly statusQuery = injectQuery(() => ({
    ...this.statusQueries.byProjectId(this.projectId),
  }));
  protected readonly statuses = computed(() => this.statusQuery.data() ?? []);
  protected readonly laneIds = computed(() =>
    this.statuses().map((status) => this.getLaneId(status.id)),
  );

  private readonly priorityLevelsQuery = injectQuery(() => ({
    ...this.priorityLevelQueries.byProjectId(this.projectId),
  }));
  protected readonly priorityLevels = computed(() => this.priorityLevelsQuery.data() ?? []);

  protected getLaneId(statusId: number) {
    return `kanban-lane-${statusId}`;
  }
}
