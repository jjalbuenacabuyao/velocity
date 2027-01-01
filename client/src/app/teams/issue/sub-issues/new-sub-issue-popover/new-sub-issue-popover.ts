import {
  Component,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import { form, FormField, FormRoot, required } from '@angular/forms/signals';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucidePlus } from '@ng-icons/lucide';
import type { BrnDialogState } from '@spartan-ng/brain/dialog';
import { injectMutation, injectQuery } from '@tanstack/angular-query';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { HlmTextareaImports } from '@spartan-ng/helm/textarea';
import { IssueMutation } from '@core/mutations';
import { StatusQuery } from '@core/queries';
import { CreateIssueRequest, Issue, MentionScope } from '@_shared/types';
import { Editor } from '@_shared/ui-widgets/editor/editor';
import { SlashCommandMenu } from '@_shared/ui-widgets/editor/slash-command-menu/slash-command-menu';
import { AssigneeSelection } from '@_shared/ui-widgets/assignee-selection/assignee-selection';
import { DateSelection } from '@_shared/ui-widgets/date-selection/date-selection';
import { PriorityLevelSelection } from '@_shared/ui-widgets/priority-level-selection/priority-level-selection';
import { ProjectSelection } from '@_shared/ui-widgets/project-selection/project-selection';
import { StatusSelection } from '@_shared/ui-widgets/status-selection/status-selection';
import { TagSelection } from '@_shared/ui-widgets/tag-selection/tag-selection';
import { TeamSelection } from '@_shared/ui-widgets/team-selection/team-selection';
import { whitespace } from '@_shared/validators';
import { LoadError } from '@_shared/ui-widgets/load-error/load-error';
import { showFormErrors } from '@_shared/utils/show-form-errors';

@Component({
  selector: 'vel-new-sub-issue-popover',
  imports: [
    LoadError,
    HlmPopoverImports,
    HlmButtonImports,
    HlmFieldImports,
    HlmInputImports,
    HlmTextareaImports,
    NgIcon,
    Editor,
    SlashCommandMenu,
    FormField,
    FormRoot,
    StatusSelection,
    PriorityLevelSelection,
    AssigneeSelection,
    DateSelection,
    ProjectSelection,
    TagSelection,
    TeamSelection,
  ],
  templateUrl: './new-sub-issue-popover.html',
  styleUrl: './new-sub-issue-popover.css',
  viewProviders: [provideIcons({ lucidePlus })],
})
export class NewSubIssuePopover {
  private issueMutation = inject(IssueMutation);
  private statusQueryService = inject(StatusQuery);

  readonly iconOnly = input(false);
  readonly alignMent = input<'start' | 'end'>('start');
  readonly defaultStatusId = input<string | null>(null);

  readonly parent = input.required<Issue>();
  private readonly workspaceId = computed(() => this.parent().workspaceId);

  readonly statusQuery = injectQuery(() => ({
    ...this.statusQueryService.getWorkspaceStatuses(this.workspaceId()),
  }));

  private readonly orderedStatuses = computed(() => {
    const statuses = this.statusQuery.data();
    if (!statuses) return statuses;

    return [...statuses].sort((a, b) => a.statusType - b.statusType);
  });

  protected readonly resolvedDefaultStatusId = computed(
    () => this.defaultStatusId() ?? this.orderedStatuses()?.[0]?.id ?? null,
  );

  readonly popoverState = signal<BrnDialogState | null>(null);
  readonly newSubIssueModel = linkedSignal<string, CreateIssueRequest>({
    source: () => this.parent().id,
    computation: () => untracked(() => this.createEmptyModel()),
  });

  private readonly applyResolvedDefaultStatus = effect(() => {
    const statusId = this.resolvedDefaultStatusId();
    if (!statusId) return;

    untracked(() => {
      if (this.newSubIssueModel().statusId === '') {
        this.newSubIssueModel.update((model) => ({ ...model, statusId }));
      }
    });
  });

  protected readonly mentionScope = computed<MentionScope | undefined>(() => {
    const { teamId } = this.newSubIssueModel();
    if (!teamId) return undefined;

    return { workspaceId: this.workspaceId(), type: 'team', id: teamId };
  });

  readonly newSubIssueForm = form(
    this.newSubIssueModel,
    (schema) => {
      required(schema.title, {
        message: 'Title is required',
      });
      whitespace(schema.title, {
        message: 'Title must not be a whitespace',
      });
      required(schema.statusId, {
        message: 'Status is required',
      });
      required(schema.teamId, {
        message: 'Team is required',
      });
      required(schema.parentIssueId, {
        message: 'Parent issue is required',
      });
    },
    {
      submission: {
        action: async () => this.submit(),
        onInvalid: (form) => showFormErrors(form),
      },
    },
  );

  readonly mutation = injectMutation(() => ({
    ...this.issueMutation.create(this.workspaceId()),
  }));

  clearForm() {
    this.newSubIssueForm().reset(this.createEmptyModel());
  }

  private submit() {
    if (this.newSubIssueForm().invalid() || this.mutation.isPending()) return;

    this.mutation.mutate(this.newSubIssueForm().value(), {
      onSuccess: () => {
        this.popoverState.set('closed');
        this.clearForm();
      },
    });
  }

  private createEmptyModel(): CreateIssueRequest {
    return {
      title: '',
      description: '',
      statusId: this.resolvedDefaultStatusId() ?? '',
      priorityLevelId: null,
      assigneeId: null,
      startDate: null,
      dueDate: null,
      projectId: null,
      milestoneId: null,
      sprintId: null,
      teamId: this.parent().teamId,
      tagIds: [],
      customFields: {},
      parentIssueId: this.parent().id,
    };
  }
}
