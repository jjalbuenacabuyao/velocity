import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { OverlayModule } from '@angular/cdk/overlay';
import { MatButtonModule } from '@angular/material/button';
import { provideNativeDateAdapter } from '@angular/material/core';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';
import { MatToolbarModule } from '@angular/material/toolbar';
import { ActivatedRoute } from '@angular/router';
import { WorklogRepo, WorkspaceRepo } from '@core/services';
import { QueryKeys } from '../scrumsheet/_store/query-keys';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { map } from 'rxjs';
import { ProfileMenu } from '@_shared/profile-menu/profile-menu';
import { NavigationToggle } from '@_shared/navigation/navigation-toggle';
import { ScrumCalendar } from './scrum-calendar/scrum-calendar';
import { MatTooltipModule } from '@angular/material/tooltip';

@Component({
  selector: 'vel-scrum',
  imports: [
    DatePipe,
    OverlayModule,
    MatButtonModule,
    MatCardModule,
    MatDatepickerModule,
    MatIconModule,
    MatToolbarModule,
    ProfileMenu,
    NavigationToggle,
    ScrumCalendar,
    MatTooltipModule,
  ],
  templateUrl: './scrum.html',
  styleUrl: './scrum.css',
  providers: [provideNativeDateAdapter()],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'grow h-full min-h-0 flex flex-col overflow-hidden',
  },
})
export class Scrum {
  private readonly route = inject(ActivatedRoute);
  private readonly queryKeyStore = inject(QueryKeys);
  private readonly workspaceRepo = inject(WorkspaceRepo);
  private readonly worklogRepo = inject(WorklogRepo);
  private readonly breakpointObserver = inject(BreakpointObserver);

  private readonly routeWithWorkspaceId = this.route.parent ?? this.route;
  private readonly workspaceId = toSignal(
    this.routeWithWorkspaceId.paramMap.pipe(map((params) => Number(params.get('workspaceId')))),
    {
      initialValue: Number(this.routeWithWorkspaceId.snapshot.paramMap.get('workspaceId')),
    },
  );

  protected readonly selectedDate = signal(this.startOfDay(new Date()));
  protected readonly isDateOverlayOpen = signal(false);
  protected readonly isHandset = toSignal(
    this.breakpointObserver.observe(Breakpoints.Handset).pipe(map((result) => result.matches)),
    { initialValue: false },
  );

  private readonly selectedDateRange = computed(() => {
    const start = this.startOfDay(this.selectedDate());
    const end = this.endOfDay(start);

    return {
      start: start.toISOString(),
      end: end.toISOString(),
    };
  });

  private readonly membersQuery = injectQuery(() => ({
    queryKey: ['workspace-members', this.workspaceId()],
    queryFn: () => this.workspaceRepo.getWorkspaceMembers(this.workspaceId()),
    enabled: this.workspaceId() > 0,
    staleTime: 5 * 60 * 1000,
  }));

  private readonly worklogsQuery = injectQuery(() => ({
    queryKey: [
      'workspace-worklogs',
      this.workspaceId(),
      this.selectedDateRange().start,
      this.selectedDateRange().end,
    ],
    queryFn: () => {
      const { start, end } = this.selectedDateRange();
      return this.worklogRepo.getWorkspaceWorkLogs(this.workspaceId(), start, end);
    },
    enabled: this.workspaceId() > 0,
  }));

  private readonly syncWorklogQueryKey = effect(() => {
    this.queryKeyStore.setWorkLogQueryKey([
      'workspace-worklogs',
      this.workspaceId(),
      this.selectedDateRange().start,
      this.selectedDateRange().end,
    ]);
  });

  protected readonly members = computed(() =>
    [...(this.membersQuery.data() ?? [])].sort((a, b) => a.firstName.localeCompare(b.firstName)),
  );
  protected readonly workLogs = computed(() => this.worklogsQuery.data() ?? []);
  protected readonly isLoading = computed(
    () => this.membersQuery.isLoading() || this.worklogsQuery.isLoading(),
  );

  protected goToPreviousDay() {
    this.shiftSelectedDate(-1);
  }

  protected goToNextDay() {
    this.shiftSelectedDate(1);
  }

  protected goToToday() {
    this.selectedDate.set(this.startOfDay(new Date()));
  }

  protected updateSelectedDate(date: Date | null) {
    if (!date) return;

    this.selectedDate.set(this.startOfDay(date));
    this.isDateOverlayOpen.set(false);
  }

  private shiftSelectedDate(days: number) {
    this.selectedDate.update((current) => {
      const next = new Date(current);
      next.setDate(next.getDate() + days);
      return this.startOfDay(next);
    });
  }

  private startOfDay(date: Date) {
    const next = new Date(date);
    next.setHours(0, 0, 0, 0);
    return next;
  }

  private endOfDay(date: Date) {
    const next = new Date(date);
    next.setHours(23, 59, 59, 999);
    return next;
  }
}
