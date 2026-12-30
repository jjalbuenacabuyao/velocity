import {
  Component,
  computed,
  effect,
  ElementRef,
  input,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { Draggable } from '@fullcalendar/angular/interaction';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { injectCanEditIssue } from '@core/permissions/editable-issues';
import { IssueFilter, User } from '@_shared/types';
import {
  IssueGroupFeed,
  IssueListScope,
} from '@_shared/ui-widgets/issue-group-feed/issue-group-feed';
import { IssueListError } from '@_shared/ui-widgets/issue-list-error/issue-list-error';
import { UserAvatar } from '@_shared/ui-widgets/user-avatar/user-avatar';

/** The unfinished issues without dates, to drag onto a day of the calendar. */
@Component({
  selector: 'vel-undated-issues',
  imports: [
    HlmButtonImports,
    HlmSkeletonImports,
    IssueGroupFeed,
    IssueListError,
    RouterLink,
    UserAvatar,
  ],
  templateUrl: './undated-issues.html',
  host: {
    class: 'flex min-h-0 flex-col',
    role: 'region',
    'aria-label': 'Issues to schedule',
  },
})
export class UndatedIssues {
  readonly workspaceId = input.required<string>();
  readonly feedScope = input.required<IssueListScope>();
  readonly filters = input<IssueFilter[]>([]);
  readonly search = input('');
  /** The colour of each status, by its id. */
  readonly colors = input.required<ReadonlyMap<string, string>>();
  /** Whose avatars to show, by id. */
  readonly assignees = input.required<ReadonlyMap<string, User>>();

  protected readonly canEditIssue = injectCanEditIssue();

  private readonly feed = viewChild.required(IssueGroupFeed);
  private readonly list = viewChild<ElementRef<HTMLElement>>('list');

  /** Those just dropped on a day have a date before the server lists them so. */
  readonly issues = computed(() =>
    this.feed()
      .issues()
      .filter((issue) => !issue.startDate && !issue.dueDate),
  );

  protected readonly canEditAny = computed(() =>
    this.issues().some(this.canEditIssue),
  );

  private readonly makeDraggable = effect((onCleanup) => {
    const list = this.list()?.nativeElement;
    if (!list) return;

    const draggable = new Draggable(list, {
      itemSelector: '[data-issue-id]',
      // The calendar draws the issue itself, once it has the date.
      eventData: { create: false },
    });
    onCleanup(() => draggable.destroy());

    // Dropping an issue back where it was is a click to the browser, and would
    // open it.
    let wasDragged = false;
    draggable.dragging.emitter.on('dragstart', () => (wasDragged = true));
    list.addEventListener('pointerdown', () => (wasDragged = false));
    list.addEventListener(
      'click',
      (event) => {
        if (!wasDragged) return;
        event.preventDefault();
        event.stopPropagation();
      },
      { capture: true },
    );
  });
}
