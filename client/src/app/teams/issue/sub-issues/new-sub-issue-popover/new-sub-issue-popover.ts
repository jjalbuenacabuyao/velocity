import { Component, inject, input, signal } from '@angular/core';
import { form, FormField, FormRoot, required } from '@angular/forms/signals';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucidePlus } from '@ng-icons/lucide';
import type { BrnDialogState } from '@spartan-ng/brain/dialog';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { HlmTextareaImports } from '@spartan-ng/helm/textarea';
import { IssueMutation } from '../../../../libs/mutations';
import { IssueQuery } from '../../../../libs/queries';
import { RouteParams } from '../../../../libs/store';
import { CreateIssueRequest, Issue } from '../../../../libs/types';
import { Editor } from '../../../../libs/ui/editor/editor';
import { AssigneeSelection } from '../../../../libs/ui/assignee-selection/assignee-selection';
import { DateSelection } from '../../../../libs/ui/date-selection/date-selection';
import { PriorityLevelSelection } from '../../../../libs/ui/priority-level-selection/priority-level-selection';
import { ProjectSelection } from '../../../../libs/ui/project-selection/project-selection';
import { StatusSelection } from '../../../../libs/ui/status-selection/status-selection';
import { TagSelection } from '../../../../libs/ui/tag-selection/tag-selection';
import { TeamSelection } from '../../../../libs/ui/team-selection/team-selection';
import { whitespace } from '../../../../libs/validators';

@Component({
  selector: 'vel-new-sub-issue-popover',
  imports: [
    HlmPopoverImports,
    HlmButtonImports,
    HlmFieldImports,
    HlmInputImports,
    HlmTextareaImports,
    NgIcon,
    Editor,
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
  private routeParams = inject(RouteParams);
  private issueMutation = inject(IssueMutation);
  private issueQuery = inject(IssueQuery);

  readonly iconOnly = input(false);
  readonly alignMent = input<'start' | 'end'>('start');
  readonly defaultStatusId = input<string | null>(null);

  private readonly workspaceId = this.routeParams.workspaceId;
  private readonly teamId = this.routeParams.teamId;
  private readonly issueId = this.routeParams.issueId;

  readonly popoverState = signal<BrnDialogState | null>(null);
  readonly newSubIssueModel = signal<CreateIssueRequest>(
    this.createEmptyModel(),
  );

  readonly newSubIssueForm = form(
    this.newSubIssueModel,
    (schema) => {
      required(schema.title, {
        message: 'Title is required',
      });
      whitespace(schema.title, {
        message: 'Title must not be a whitespace',
      });
      required(schema.description, {
        message: 'Description is required',
      });
      whitespace(schema.description, {
        message: 'Description must not be a whitespace',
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
      },
    },
  );

  readonly mutation = injectMutation(() => ({
    ...this.issueMutation.create(this.workspaceId()!),
  }));

  clearForm() {
    this.newSubIssueForm().reset(this.createEmptyModel());
  }

  private submit() {
    if (this.newSubIssueForm().invalid() || this.mutation.isPending()) return;

    this.mutation.mutate(this.newSubIssueForm().value(), {
      onSuccess: (data, _vars, _onMutateResult, context) => {
        if (this.teamId()) {
          context.client.setQueryData(
            this.issueQuery.keys.teamIssues(this.teamId()!),
            (old: Issue[]) => {
              return old.map((i) => {
                if (i.id !== data.id) return i;
                return data;
              });
            },
          );
        }

        this.popoverState.set('closed');
        this.clearForm();
      },
    });
  }

  private createEmptyModel(): CreateIssueRequest {
    return {
      title: '',
      description: '',
      order: 'm',
      statusId: this.defaultStatusId() ?? '',
      priorityLevelId: null,
      assigneeId: null,
      startDate: null,
      dueDate: null,
      projectId: null,
      sprintId: null,
      teamId: this.teamId()!,
      tagIds: [],
      parentIssueId: this.issueId(),
    };
  }
}
