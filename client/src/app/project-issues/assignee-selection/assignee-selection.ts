import { OverlayModule } from '@angular/cdk/overlay';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import {
  MatAutocompleteModule,
  MatAutocompleteSelectedEvent,
} from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatTooltipModule } from '@angular/material/tooltip';
import { IssueMutations } from '@core/mutations';
import { IssueQueries, WorkspaceQueries } from '@core/queries';
import { MinimalIssue, UpdateIssueRequest, User } from '@core/types';
import { injectMutation, injectQuery } from '@tanstack/angular-query-experimental';

@Component({
  selector: 'vel-assignee-selection',
  imports: [
    OverlayModule,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatAutocompleteModule,
    MatChipsModule,
  ],
  templateUrl: './assignee-selection.html',
  styleUrl: './assignee-selection.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AssigneeSelection {
  private readonly issueMutations = inject(IssueMutations);
  private readonly issueQueries = inject(IssueQueries);
  private readonly workspaceQueries = inject(WorkspaceQueries);

  readonly projectId = input.required<number>();
  readonly workspaceId = input.required<number>();
  readonly issueId = input.required<number>();
  readonly assignees = input<User[]>([]);
  readonly showValue = input(false);

  private readonly issuesQueryKey = computed(() => this.issueQueries.keys.byProjectId(this.projectId()));
  private readonly workspaceMembersQuery = injectQuery(() => ({
    ...this.workspaceQueries.membersByWorkspaceId(this.workspaceId()),
    enabled: this.workspaceId() > 0,
  }));
  protected readonly availableAssignees = computed(() => this.workspaceMembersQuery.data() ?? []);
  protected readonly assigneeOptions = computed(() => {
    const assigneesById = new Map<number, User>();

    for (const assignee of this.availableAssignees()) {
      assigneesById.set(assignee.id, assignee);
    }

    for (const assignee of this.assignees()) {
      if (!assigneesById.has(assignee.id)) {
        assigneesById.set(assignee.id, assignee);
      }
    }

    return [...assigneesById.values()];
  });
  protected readonly currentAssigneeIds = signal<number[]>([]);
  protected readonly draftAssigneeIds = signal<number[]>([]);
  protected readonly isOverlayOpen = signal(false);
  protected readonly assigneeInputValue = signal('');
  protected readonly currentAssignees = computed(() => {
    const currentAssigneeIds = new Set(this.currentAssigneeIds());
    return this.assigneeOptions().filter((assignee) => currentAssigneeIds.has(assignee.id));
  });
  protected readonly selectedAssignees = computed(() => {
    const selectedAssigneeIds = new Set(this.draftAssigneeIds());
    return this.assigneeOptions().filter((assignee) => selectedAssigneeIds.has(assignee.id));
  });
  protected readonly primaryAssignee = computed(() => this.currentAssignees()[0] ?? null);
  protected readonly filteredAssigneeOptions = computed(() => {
    const query = this.assigneeInputValue().trim().toLowerCase();
    const selectedAssigneeIds = new Set(this.draftAssigneeIds());

    return this.assigneeOptions().filter((assignee) => {
      if (selectedAssigneeIds.has(assignee.id)) return false;
      if (!query) return true;

      return this.getAssigneeLabel(assignee).toLowerCase().includes(query);
    });
  });
  protected readonly tooltip = computed(() => {
    const currentAssignees = this.currentAssignees();
    if (!currentAssignees.length) return 'Assignees: Unassigned';

    return `Assignees: ${currentAssignees.map((assignee) => this.getAssigneeLabel(assignee)).join(', ')}`;
  });
  protected readonly summaryLabel = computed(() => {
    const currentAssignees = this.currentAssignees();

    if (!currentAssignees.length) return 'Unassigned';
    if (currentAssignees.length === 1) return this.getAssigneeLabel(currentAssignees[0]);

    return `${this.getAssigneeLabel(currentAssignees[0])} +${currentAssignees.length - 1}`;
  });

  protected readonly mutation = injectMutation(() => ({
    ...this.issueMutations.update(this.projectId()),
    onMutate: ({ id, req }, context) => {
      const previousAssigneeIds = this.currentAssigneeIds();
      const nextAssigneeIds = [...(req.assigneeIds ?? [])];
      const nextAssignees = this.assigneeOptions().filter((assignee) =>
        nextAssigneeIds.includes(assignee.id),
      );
      const previousIssues = context.client.getQueryData<MinimalIssue[]>(this.issuesQueryKey());

      context.client.setQueryData<MinimalIssue[]>(this.issuesQueryKey(), (currentIssues = []) =>
        currentIssues.map((issue) =>
          issue.id === id
            ? {
                ...issue,
                assignees: nextAssignees,
              }
            : issue,
        ),
      );
      this.currentAssigneeIds.set(nextAssigneeIds);

      return {
        previousIssues,
        previousAssigneeIds,
      };
    },
    onError: (_error, _variables, rollbackState, context) => {
      if (!rollbackState) return;

      this.currentAssigneeIds.set(rollbackState.previousAssigneeIds);
      context.client.setQueryData(this.issuesQueryKey(), rollbackState.previousIssues);
    },
  }));

  private readonly syncCurrentSelection = effect(() => {
    const nextAssigneeIds = this.assignees().map((assignee) => assignee.id);
    this.currentAssigneeIds.set(nextAssigneeIds);

    if (!this.isOverlayOpen()) {
      this.draftAssigneeIds.set([...nextAssigneeIds]);
    }
  });

  protected updateAssigneeInput(value: string) {
    this.assigneeInputValue.set(value);
  }

  protected openOverlay() {
    this.draftAssigneeIds.set([...this.currentAssigneeIds()]);
    this.assigneeInputValue.set('');
    this.isOverlayOpen.set(true);
  }

  protected cancel() {
    this.draftAssigneeIds.set([...this.currentAssigneeIds()]);
    this.assigneeInputValue.set('');
    this.isOverlayOpen.set(false);
  }

  protected selectAssignee(event: MatAutocompleteSelectedEvent, input: HTMLInputElement) {
    const selectedAssignee = event.option.value as User;
    if (!selectedAssignee) return;

    this.draftAssigneeIds.update((currentAssigneeIds) => [
      ...currentAssigneeIds,
      selectedAssignee.id,
    ]);
    this.assigneeInputValue.set('');
    input.value = '';
    event.option.deselect();
  }

  protected removeAssignee(assigneeId: number) {
    this.draftAssigneeIds.update((currentAssigneeIds) =>
      currentAssigneeIds.filter((selectedAssigneeId) => selectedAssigneeId !== assigneeId),
    );
  }

  protected save() {
    this.saveSelection(this.draftAssigneeIds());
    this.assigneeInputValue.set('');
    this.isOverlayOpen.set(false);
  }

  protected hasChanges() {
    const current = this.currentAssigneeIds();
    const draft = this.draftAssigneeIds();

    if (current.length !== draft.length) return true;

    return current.some((assigneeId, index) => assigneeId !== draft[index]);
  }

  protected getAssigneeLabel(user: User) {
    const fullName = `${user.firstName} ${user.lastName}`.trim();
    return fullName || user.email;
  }

  protected getAssigneeInitials(user: User) {
    const initials = `${user.firstName[0] ?? ''}${user.lastName[0] ?? ''}`.trim();
    return initials || user.email.slice(0, 2).toUpperCase();
  }

  private saveSelection(assigneeIds: number[]) {
    this.mutation.mutate({
      id: this.issueId(),
      req: {
        projectId: this.projectId(),
        assigneeIds: [...assigneeIds],
      } as UpdateIssueRequest,
    });
  }
}
