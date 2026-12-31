import {
  Component,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideChevronLeft,
  lucideChevronRight,
  lucidePlus,
} from '@ng-icons/lucide';
import { queryParams } from '@signality/core';
import { storage } from '@signality/core/browser/storage';
import { injectMutation, injectQuery } from '@tanstack/angular-query';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCheckboxImports } from '@spartan-ng/helm/checkbox';
import { HlmToggleGroupImports } from '@spartan-ng/helm/toggle-group';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { Session } from '@core/auth';
import { ScrumTaskMutation } from '@core/mutations';
import { injectPageTitle } from '@core/navigation/page-title';
import { ScrumsheetQuery } from '@core/queries';
import { User } from '@_shared/types';
import { LoadError } from '@_shared/ui-widgets/load-error/load-error';
import { BreakpointService } from '@_shared/utils';
import {
  dayAfterStep,
  readDay,
} from '../teams/team-issues/issue-calendar/calendar-dates';
import { ChangeScopeDialog } from './change-scope-dialog/change-scope-dialog';
import {
  ScrumCalendar,
  SheetSpan,
  ShownDates,
  TaskMove,
} from './scrum-calendar/scrum-calendar';
import { ScrumTaskDialog } from './scrum-task-dialog/scrum-task-dialog';
import { ScrumsheetOwnerSelection } from './scrumsheet-owner-selection/scrumsheet-owner-selection';
import { localTimeZone, movesAlone } from './task-repeat';
import { defaultTimes, TaskTimes, toTaskTimes } from './task-times';

const SPANS: { value: SheetSpan; label: string }[] = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
];

@Component({
  selector: 'vel-scrumsheet',
  imports: [
    ChangeScopeDialog,
    HlmButtonImports,
    HlmCheckboxImports,
    HlmToggleGroupImports,
    HlmTooltipImports,
    LoadError,
    NgIcon,
    ScrumCalendar,
    ScrumsheetOwnerSelection,
    ScrumTaskDialog,
  ],
  templateUrl: './scrumsheet.html',
  viewProviders: [
    provideIcons({ lucideChevronLeft, lucideChevronRight, lucidePlus }),
  ],
  host: { class: 'flex h-full min-h-0 flex-col' },
})
export class Scrumsheet {
  readonly workspaceId = input.required<string>();

  private readonly scrumsheetQuery = inject(ScrumsheetQuery);
  private readonly scrumTaskMutation = inject(ScrumTaskMutation);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly session = inject(Session);
  private readonly isMobile = inject(BreakpointService).isMobile;

  private readonly syncPageTitle = injectPageTitle(() => 'Scrumsheet');

  protected readonly spans = SPANS;
  private readonly chosenSpan = storage<SheetSpan | null>(
    'velocity:scrumsheet-span',
    null,
    {
      serializer: {
        read: (raw) => SPANS.find(({ value }) => value === raw)?.value ?? null,
        write: (span) => String(span),
      },
    },
  );
  protected readonly span = computed(
    () => this.chosenSpan() ?? (this.isMobile() ? 'day' : 'week'),
  );

  protected readonly showsWeekends = storage(
    'velocity:scrumsheet-weekends',
    false,
  );

  // Kept in the URL, so that a sheet can be linked to, and coming back from an
  // issue shows the same one.
  private readonly urlParams = queryParams<{
    date?: string | string[];
    user?: string | string[];
  }>();
  protected readonly day = computed(() => readDay(this.urlParams().date));

  protected readonly userId = computed(() => this.session.userId() ?? '');
  protected readonly ownerId = computed(() => {
    const user = this.urlParams().user;
    return (Array.isArray(user) ? user[0] : user) || this.userId();
  });
  protected readonly isMine = computed(() => this.ownerId() === this.userId());

  private readonly ownersQuery = injectQuery(() =>
    this.scrumsheetQuery.getOwners(this.workspaceId()),
  );
  protected readonly owners = computed(() => this.ownersQuery.data() ?? []);
  protected readonly owner = computed(
    () => this.owners().find(({ id }) => id === this.ownerId()) ?? null,
  );

  private readonly calendar = viewChild(ScrumCalendar);
  private readonly taskDialog = viewChild.required(ScrumTaskDialog);
  private readonly changeScope = viewChild.required(ChangeScopeDialog);

  protected readonly shown = signal<ShownDates | null>(null);
  private readonly tasksQuery = injectQuery(() => {
    const shown = this.shown();

    return {
      ...this.scrumsheetQuery.getTasks(
        this.workspaceId(),
        this.ownerId(),
        shown?.from ?? '',
        shown?.to ?? '',
      ),
      enabled: shown !== null && this.ownerId() !== '',
    };
  });
  protected readonly tasks = computed(() => this.tasksQuery.data() ?? []);
  protected readonly isRefreshing = computed(
    () => this.tasksQuery.isPending() || this.tasksQuery.isPlaceholderData(),
  );
  protected readonly hasLoadError = computed(
    () => this.tasksQuery.isError() && this.tasksQuery.data() === undefined,
  );

  private readonly moveMutation = injectMutation(() =>
    this.scrumTaskMutation.update(this.workspaceId(), this.userId()),
  );

  protected selectSpan(value: SheetSpan | SheetSpan[] | null | undefined) {
    if (value && !Array.isArray(value)) this.chosenSpan.set(value);
  }

  protected step(step: 1 | -1) {
    this.show({ date: dayAfterStep(this.day(), this.span(), step) });
  }

  protected showToday() {
    this.show({ date: null });
  }

  protected showOwner({ id }: User) {
    this.show({ user: id === this.userId() ? null : id });
  }

  protected showMine() {
    this.show({ user: null });
  }

  protected add(times: TaskTimes) {
    this.taskDialog().add(times, () => this.calendar()?.revealDraft() ?? null);
  }

  protected newTaskTimes(): TaskTimes {
    const shown = this.shown();
    const now = new Date();
    const isNow = !shown || (now >= shown.periodStart && now < shown.periodEnd);

    return defaultTimes(isNow ? null : this.day());
  }

  protected async move({ task, times, revert }: TaskMove) {
    const from = toTaskTimes(task).day!;
    const isAsked =
      task.series && !movesAlone(task, from, toTaskTimes(times).day!);
    const scope = isAsked ? await this.changeScope().ask(task.series!) : 'one';
    if (!scope) {
      revert();
      return;
    }

    this.moveMutation.mutate({
      task,
      scope,
      req: {
        ...times,
        ...(scope === 'later' && { timeZone: localTimeZone() }),
      },
    });
  }

  protected retry() {
    void this.tasksQuery.refetch();
  }

  private show(queryParams: { date?: string | null; user?: string | null }) {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
}
