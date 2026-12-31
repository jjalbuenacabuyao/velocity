import {
  ConnectedPosition,
  OverlayPositionBuilder,
} from '@angular/cdk/overlay';
import {
  afterNextRender,
  afterRenderEffect,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  input,
  signal,
  viewChild,
} from '@angular/core';
import {
  form,
  FormField,
  FormRoot,
  maxLength,
  required,
} from '@angular/forms/signals';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideChevronDown, lucideX } from '@ng-icons/lucide';
import { injectMutation } from '@tanstack/angular-query';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCheckboxImports } from '@spartan-ng/helm/checkbox';
import { HlmDialog, HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmToggleGroupImports } from '@spartan-ng/helm/toggle-group';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { ScrumTaskMutation } from '@core/mutations';
import {
  Issue,
  ScrumRepeat,
  ScrumTask,
  ScrumTaskDraft,
  ScrumTaskIssue,
  UpdateScrumTaskRequest,
} from '@_shared/types';
import { ColorSelect } from '@_shared/ui-widgets/color-select/color-select';
import { DateSelection } from '@_shared/ui-widgets/date-selection/date-selection';
import { Editor } from '@_shared/ui-widgets/editor/editor';
import { LoadError } from '@_shared/ui-widgets/load-error/load-error';
import { TimeSelection } from '@_shared/ui-widgets/time-selection/time-selection';
import { BreakpointService, colorMapping } from '@_shared/utils';
import { showFormErrors } from '@_shared/utils/show-form-errors';
import { whitespace } from '@_shared/validators';
import { LinkIssuePopover } from '../../teams/issue/issue-relations/link-issue-popover/link-issue-popover';
import { ChangeScopeDialog } from '../change-scope-dialog/change-scope-dialog';
import { DeleteScrumTaskAlertDialog } from '../delete-scrum-task-alert-dialog/delete-scrum-task-alert-dialog';
import { RepeatSelection } from '../repeat-selection/repeat-selection';
import { ScrumTaskDetails } from '../scrum-task-details/scrum-task-details';
import { TaskIssueLink } from '../task-issue-link/task-issue-link';
import { DEFAULT_TASK_COLOR } from '../task-colors';
import {
  firstDay,
  localTimeZone,
  movesAlone,
  sameRepeat,
  weekdayOf,
} from '../task-repeat';
import {
  defaultTimes,
  endOf,
  isOver,
  minutesUntil,
  TaskTimes,
  toTaskTimes,
  toTimeSpan,
} from '../task-times';

type TaskForm = TaskTimes &
  Pick<ScrumTask, 'title' | 'description' | 'isDone' | 'color' | 'isFree'> & {
    repeat: ScrumRepeat | null;
  };

// Beside what was clicked, on the right if there's room. In the day view, where
// a task is as wide as the page, over the end of it.
const POPOVER_POSITIONS: ConnectedPosition[] = [
  {
    originX: 'end',
    originY: 'top',
    overlayX: 'start',
    overlayY: 'top',
    offsetX: 8,
  },
  {
    originX: 'start',
    originY: 'top',
    overlayX: 'end',
    overlayY: 'top',
    offsetX: -8,
  },
  {
    originX: 'end',
    originY: 'top',
    overlayX: 'end',
    overlayY: 'top',
    offsetX: -8,
  },
];

function blankTask(times: TaskTimes): TaskForm {
  return {
    title: '',
    description: '',
    // What is already over is being recorded rather than planned.
    isDone: isOver(times),
    color: DEFAULT_TASK_COLOR,
    isFree: false,
    repeat: null,
    ...times,
  };
}

/** A popover beside the task on the calendar, and a dialog on a phone. */
@Component({
  selector: 'vel-scrum-task-dialog',
  imports: [
    ChangeScopeDialog,
    ColorSelect,
    DateSelection,
    DeleteScrumTaskAlertDialog,
    Editor,
    FormField,
    FormRoot,
    HlmButtonImports,
    HlmCheckboxImports,
    HlmDialogImports,
    HlmFieldImports,
    HlmInputImports,
    HlmPopoverImports,
    HlmSkeletonImports,
    HlmToggleGroupImports,
    HlmTooltipImports,
    LinkIssuePopover,
    LoadError,
    NgIcon,
    RepeatSelection,
    ScrumTaskDetails,
    TaskIssueLink,
    TimeSelection,
  ],
  templateUrl: './scrum-task-dialog.html',
  viewProviders: [provideIcons({ lucideChevronDown, lucideX })],
})
export class ScrumTaskDialog {
  readonly workspaceId = input.required<string>();
  /** The signed-in user, who can only change their own tasks. */
  readonly userId = input.required<string>();

  private readonly scrumTaskMutation = inject(ScrumTaskMutation);

  private readonly injector = inject(Injector);
  private readonly overlayPosition = inject(OverlayPositionBuilder);
  private readonly isMobile = inject(BreakpointService).isMobile;

  private readonly dialog = viewChild.required(HlmDialog);
  private readonly changeScope = viewChild.required(ChangeScopeDialog);
  private readonly content = viewChild('content', { read: ElementRef });

  protected readonly state = signal<'open' | 'closed'>('closed');
  private readonly isAdding = signal(false);
  private readonly anchor = signal<DOMRect | null>(null);

  protected readonly popoverPosition = computed(() => {
    const anchor = this.anchor();

    return anchor && !this.isMobile()
      ? this.overlayPosition
          .flexibleConnectedTo(anchor)
          .withPositions(POPOVER_POSITIONS)
          .withFlexibleDimensions(false)
          .withViewportMargin(8)
      : null;
  });

  // What is added to the form can make it too tall for where it opened.
  private readonly keepOnScreen = afterRenderEffect((onCleanup) => {
    const content = this.content()?.nativeElement;
    if (!content) return;

    const observer = new ResizeObserver(() => this.dialog().updatePosition());
    observer.observe(content);
    onCleanup(() => observer.disconnect());
  });

  /** The task that is open, or null while adding one. */
  protected readonly task = signal<ScrumTask | null>(null);
  protected readonly canEdit = computed(() => {
    const task = this.task();
    return !task || task.userId === this.userId();
  });

  protected readonly issues = signal<ScrumTaskIssue[]>([]);
  protected readonly issueIds = computed(() =>
    this.issues().map(({ id }) => id),
  );

  // Only once saving is tried. Until then the error would come up, and move the
  // form, just from going on to another field.
  protected readonly needsTitle = signal(false);
  protected readonly model = signal(blankTask(defaultTimes(null)));
  protected readonly taskForm = form(
    this.model,
    (schema) => {
      required(schema.title, {
        message: 'Title is required',
        when: () => this.needsTitle(),
      });
      whitespace(schema.title, { message: 'Title must not be a whitespace' });
      maxLength(schema.title, 255, {
        message: 'Title must be 255 characters or less',
      });
    },
    {
      submission: {
        action: async () => this.save(),
        onInvalid: (form) => showFormErrors(form),
      },
    },
  );

  protected readonly end = computed(() => endOf(this.model()));
  protected readonly colorClass = colorMapping;

  /** The task being added, for the calendar to show where it will be. */
  readonly draft = computed<ScrumTaskDraft | null>(() => {
    const { title, isDone, color, isFree, repeat, ...times } = this.model();
    const span = toTimeSpan(times);

    return this.isAdding() && span
      ? { title, isDone: isDone && !repeat, color, isFree, ...span }
      : null;
  });

  protected readonly createMutation = injectMutation(() =>
    this.scrumTaskMutation.create(this.workspaceId(), this.userId()),
  );
  protected readonly createSeriesMutation = injectMutation(() =>
    this.scrumTaskMutation.createSeries(this.workspaceId(), this.userId()),
  );
  protected readonly updateMutation = injectMutation(() =>
    this.scrumTaskMutation.update(this.workspaceId(), this.userId()),
  );
  protected readonly isSaving = computed(
    () =>
      this.createMutation.isPending() ||
      this.createSeriesMutation.isPending() ||
      this.updateMutation.isPending(),
  );

  /** Opens beside the draft, which `findDraft` looks for once it is drawn. */
  add(times: TaskTimes, findDraft: () => DOMRect | null) {
    this.fill(null, blankTask(times));
    this.isAdding.set(true);

    afterNextRender(() => requestAnimationFrame(() => this.show(findDraft())), {
      injector: this.injector,
    });
  }

  open(task: ScrumTask, anchor: DOMRect) {
    const { series } = task;
    this.fill(task, {
      title: task.title,
      description: task.description,
      isDone: task.isDone,
      color: task.color,
      isFree: task.isFree,
      repeat: series && {
        weekdays: series.weekdays,
        weeks: series.weeks,
        endsOn: series.endsOn,
      },
      ...toTaskTimes(task),
    });
    this.show(anchor);
  }

  close() {
    this.dialog().close();
  }

  protected setState(state: 'open' | 'closed') {
    this.state.set(state);
    if (state === 'closed') this.isAdding.set(false);
  }

  protected setEnd(end: string) {
    const minutes = minutesUntil(this.model(), end);
    if (minutes) this.model.update((model) => ({ ...model, minutes }));
  }

  protected setRepeat(repeat: ScrumRepeat | null) {
    this.model.update((model) => ({
      ...model,
      repeat,
      day: repeat ? firstDay(repeat, model.day!) : model.day,
    }));
  }

  /** Keeps the repeat and a date that was just picked in step. */
  protected fitToDay() {
    const { day, repeat } = this.model();
    if (!repeat || !day) return;

    if (repeat.weekdays.length === 1) {
      this.setRepeat({ ...repeat, weekdays: [weekdayOf(day)] });
    } else if (!sameRepeat(repeat, this.task()?.series ?? null)) {
      // The date field doesn't take another date before it has drawn this one.
      afterNextRender(() => this.setRepeat(repeat), {
        injector: this.injector,
      });
    }
  }

  // The arrow keys choose a color with a click too, one that no pointer made,
  // and may have further to go.
  protected closeAfterPointer(click: MouseEvent, list: { close: () => void }) {
    if (click.detail > 0) list.close();
  }

  protected setIsFree(value: unknown) {
    this.model.update((model) => ({ ...model, isFree: value === 'free' }));
  }

  protected linkIssue({ id, issueKey, title, teamId }: Issue) {
    this.issues.update((issues) => [
      ...issues,
      { id, issueKey, title, teamId },
    ]);
  }

  protected unlinkIssue(id: string) {
    this.issues.update((issues) => issues.filter((issue) => issue.id !== id));
  }

  private fill(task: ScrumTask | null, values: TaskForm) {
    this.task.set(task);
    this.issues.set(task?.issues ?? []);
    this.needsTitle.set(false);
    this.taskForm().reset(values);
  }

  private show(anchor: DOMRect | null) {
    this.anchor.set(anchor);
    // The darkened page is for the dialog.
    this.dialog().setOverlayClass(
      anchor && !this.isMobile() ? 'bg-transparent' : undefined,
    );
    this.state.set('open');
  }

  private save() {
    const model = this.model();
    const span = toTimeSpan(model);
    if (!span || this.isSaving()) return;

    const { title, description, isDone, color, isFree, repeat } = model;
    const fields = {
      title: title.trim(),
      description,
      isDone,
      color,
      isFree,
      ...span,
    };
    const issueIds = this.issueIds();
    const onSuccess = () => this.close();

    const task = this.task();
    if (task?.series) {
      void this.saveDay(task, fields);
    } else if (repeat) {
      this.createSeriesMutation.mutate(
        {
          ...fields,
          ...repeat,
          issueIds,
          timeZone: localTimeZone(),
          taskId: task?.id,
        },
        { onSuccess },
      );
    } else if (task) {
      this.updateMutation.mutate(
        {
          task,
          req: { ...fields, ...(this.isRelinked(task) && { issueIds }) },
        },
        { onSuccess },
      );
    } else {
      this.createMutation.mutate({ ...fields, issueIds }, { onSuccess });
    }
  }

  /** Sends only what changed, as the later ones may be different in the rest. */
  private async saveDay(task: ScrumTask, fields: UpdateScrumTaskRequest) {
    const series = task.series!;
    const { repeat, day } = this.model();
    const from = toTaskTimes(task).day!;
    const { startsAt, endsAt, isAllDay } = fields;
    const isMoved =
      isAllDay !== task.isAllDay ||
      Date.parse(startsAt!) !== Date.parse(task.startsAt) ||
      Date.parse(endsAt!) !== Date.parse(task.endsAt);
    const times = { startsAt, endsAt, isAllDay };
    const req: UpdateScrumTaskRequest = {
      ...(fields.title !== task.title && { title: fields.title }),
      ...(fields.description !== task.description && {
        description: fields.description,
      }),
      ...(fields.isDone !== task.isDone && { isDone: fields.isDone }),
      ...(fields.color !== task.color && { color: fields.color }),
      ...(fields.isFree !== task.isFree && { isFree: fields.isFree }),
      ...(this.isRelinked(task) && { issueIds: this.issueIds() }),
      ...(isMoved && times),
    };
    const onSuccess = () => this.close();

    if (!repeat) {
      this.updateMutation.mutate(
        { task, req: { ...req, stopsRepeating: true } },
        { onSuccess },
      );
      return;
    }

    // On a single weekday, another date is a move and not another repeat.
    const isSameRepeat =
      sameRepeat(repeat, series) ||
      (day !== from &&
        series.weekdays.length === 1 &&
        sameRepeat(repeat, { ...series, weekdays: [weekdayOf(day!)] }));
    if (!isSameRepeat) {
      this.updateMutation.mutate(
        {
          task,
          scope: 'later',
          req: { ...req, ...times, ...repeat, timeZone: localTimeZone() },
        },
        { onSuccess },
      );
      return;
    }

    const changes = Object.keys(req);
    if (changes.length === 0) {
      this.close();
      return;
    }
    const isAlone =
      changes.every((field) => field === 'isDone') ||
      movesAlone(task, from, day!);
    const scope = isAlone ? 'one' : await this.changeScope().ask(series);
    if (!scope) return;

    this.updateMutation.mutate(
      {
        task,
        scope,
        req: {
          ...req,
          ...(scope === 'later' && isMoved && { timeZone: localTimeZone() }),
        },
      },
      { onSuccess },
    );
  }

  private isRelinked(task: ScrumTask): boolean {
    const linked = task.issues.map(({ id }) => id);
    const issueIds = this.issueIds();

    return (
      linked.length !== issueIds.length ||
      linked.some((id) => !issueIds.includes(id))
    );
  }
}
