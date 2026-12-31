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
  ScrumTask,
  ScrumTaskDraft,
  ScrumTaskIssue,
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
import { DeleteScrumTaskAlertDialog } from '../delete-scrum-task-alert-dialog/delete-scrum-task-alert-dialog';
import { ScrumTaskDetails } from '../scrum-task-details/scrum-task-details';
import { TaskIssueLink } from '../task-issue-link/task-issue-link';
import { DEFAULT_TASK_COLOR } from '../task-colors';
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
  Pick<ScrumTask, 'title' | 'description' | 'isDone' | 'color' | 'isFree'>;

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
    ...times,
  };
}

/** A popover beside the task on the calendar, and a dialog on a phone. */
@Component({
  selector: 'vel-scrum-task-dialog',
  imports: [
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
    const { title, isDone, color, isFree, ...times } = this.model();
    const span = toTimeSpan(times);

    return this.isAdding() && span
      ? { title, isDone, color, isFree, ...span }
      : null;
  });

  protected readonly createMutation = injectMutation(() =>
    this.scrumTaskMutation.create(this.workspaceId(), this.userId()),
  );
  protected readonly updateMutation = injectMutation(() =>
    this.scrumTaskMutation.update(this.workspaceId(), this.userId()),
  );
  protected readonly isSaving = computed(
    () => this.createMutation.isPending() || this.updateMutation.isPending(),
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
    this.fill(task, {
      title: task.title,
      description: task.description,
      isDone: task.isDone,
      color: task.color,
      isFree: task.isFree,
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

    const { title, description, isDone, color, isFree } = model;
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
    if (!task) {
      this.createMutation.mutate({ ...fields, issueIds }, { onSuccess });
      return;
    }

    const linked = task.issues.map(({ id }) => id);
    const relinked =
      linked.length !== issueIds.length ||
      linked.some((id) => !issueIds.includes(id));
    this.updateMutation.mutate(
      { id: task.id, req: { ...fields, ...(relinked && { issueIds }) } },
      { onSuccess },
    );
  }
}
