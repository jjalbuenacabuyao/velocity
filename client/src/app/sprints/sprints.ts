import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatToolbarModule } from '@angular/material/toolbar';
import { ActivatedRoute } from '@angular/router';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { map } from 'rxjs';
import { Loader } from '@_shared/loader/loader';
import { NavigationToggle } from '@_shared/navigation/navigation-toggle';
import { ProfileMenu } from '@_shared/profile-menu/profile-menu';
import { SprintRepo } from '@core/services';
import { MatExpansionModule } from '@angular/material/expansion';
import { Empty } from './empty/empty';
import { MatButtonModule } from '@angular/material/button';
import { ActiveSprintCard } from './active-sprint-card/active-sprint-card';
import { UpcomingSprints } from './upcoming-sprints/upcoming-sprints';

@Component({
  selector: 'vel-sprints',
  imports: [
    Loader,
    MatCardModule,
    MatIconModule,
    MatToolbarModule,
    NavigationToggle,
    ProfileMenu,
    MatExpansionModule,
    Empty,
    MatButtonModule,
    ActiveSprintCard,
    UpcomingSprints,
  ],
  templateUrl: './sprints.html',
  styleUrl: './sprints.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Sprints {
  private readonly route = inject(ActivatedRoute);
  private readonly sprintRepo = inject(SprintRepo);

  protected readonly workspaceId = toSignal(
    this.route.parent!.paramMap.pipe(map((params) => Number(params.get('workspaceId')))),
    {
      initialValue: Number(this.route.parent!.snapshot.paramMap.get('workspaceId')),
    },
  );

  private readonly hasValidWorkspaceId = computed(
    () => Number.isFinite(this.workspaceId()) && this.workspaceId() > 0,
  );

  private readonly sprintsQuery = injectQuery(() => ({
    queryKey: ['sprints', this.workspaceId()],
    queryFn: () => this.sprintRepo.getSprintsByWorkspaceId(this.workspaceId()),
    enabled: this.hasValidWorkspaceId(),
    staleTime: 5 * 60 * 1000,
  }));

  protected readonly sprints = computed(() => this.sprintsQuery.data() ?? []);
  protected readonly isLoading = computed(() => this.sprintsQuery.isLoading());
  protected readonly hasSprints = computed(() => this.sprints().length > 0);
  protected readonly activeSprint = computed(() => this.sprints().find(s => s.status === 'Active'))
  protected readonly upcomingSprints = computed(() => this.sprints().filter(s => s.status === 'Upcoming'))
  protected readonly statusSummaries = computed(() => {
    const summaryMap = new Map<string, number>([
      ['Active', 0],
      ['Upcoming', 0],
      ['Completed', 0],
    ]);

    for (const sprint of this.sprints()) {
      const status = this.normalizeStatus(sprint.status);
      summaryMap.set(status, (summaryMap.get(status) ?? 0) + 1);
    }

    return Array.from(summaryMap.entries()).map(([label, count]) => ({ label, count }));
  });

  protected trackByLabel(_index: number, summary: { label: string }) {
    return summary.label;
  }

  protected trackBySprintId(_index: number, sprint: { id: number }) {
    return sprint.id;
  }

  protected getSprintLengthInDays(startDate: string, endDate: string) {
    const start = new Date(startDate);
    const end = new Date(endDate);
    const millisecondsPerDay = 24 * 60 * 60 * 1000;
    const diffInDays = Math.floor((end.getTime() - start.getTime()) / millisecondsPerDay) + 1;

    return Math.max(diffInDays, 1);
  }

  protected getStatusClass(status: string) {
    switch (this.normalizeStatus(status)) {
      case 'Active':
        return 'status-active';
      case 'Completed':
        return 'status-completed';
      default:
        return 'status-upcoming';
    }
  }

  private normalizeStatus(status: string) {
    const trimmedStatus = status.trim().toLowerCase();

    switch (trimmedStatus) {
      case 'active':
        return 'Active';
      case 'completed':
        return 'Completed';
      default:
        return 'Upcoming';
    }
  }
}
