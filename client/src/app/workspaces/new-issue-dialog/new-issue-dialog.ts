import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialog, HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmLabelImports } from '@spartan-ng/helm/label';
import { HlmTextareaImports } from '@spartan-ng/helm/textarea';
import { Editor } from '../../libs/ui/editor/editor';
import { form, required, FormField, FormRoot } from '@angular/forms/signals';
import { whitespace } from '../../libs/validators';
import { StatusSelection } from '../../libs/ui/status-selection/status-selection';
import { PriorityLevelSelection } from '../../libs/ui/priority-level-selection/priority-level-selection';
import { AssigneeSelection } from '../../libs/ui/assignee-selection/assignee-selection';
import { DateSelection } from '../../libs/ui/date-selection/date-selection';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { ProjectSelection } from '../../libs/ui/project-selection/project-selection';
import { TagSelection } from '../../libs/ui/tag-selection/tag-selection';
import { TeamSelection } from '../../libs/ui/team-selection/team-selection';
import { lucideChevronRight } from '@ng-icons/lucide';
import { NgIcon } from '@ng-icons/core';
import { IssueMutation } from '../../libs/mutations';
import {
  injectMutation,
  QueryClient,
} from '@tanstack/angular-query-experimental';
import { CreateIssueRequest, Issue } from '../../libs/types';
import { RouteParams } from '../../libs/store';
import { IssueQuery } from '../../libs/queries';

@Component({
  selector: 'vel-new-issue-dialog',
  imports: [
    HlmDialogImports,
    HlmButtonImports,
    HlmFieldImports,
    HlmLabelImports,
    HlmInputImports,
    HlmTextareaImports,
    Editor,
    FormField,
    FormRoot,
    StatusSelection,
    PriorityLevelSelection,
    AssigneeSelection,
    DateSelection,
    HlmTooltipImports,
    ProjectSelection,
    TagSelection,
    TeamSelection,
    NgIcon,
  ],
  templateUrl: './new-issue-dialog.html',
  styleUrl: './new-issue-dialog.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NewIssueDialog {
  readonly defaultStatusId = input<string | null>(null);
  readonly defaultPriorityLevelId = input<string | null>(null);
  readonly defaultAssigneeId = input<string | null>(null);

  private routeParams = inject(RouteParams);
  private issueMutation = inject(IssueMutation);
  private issueQuery = inject(IssueQuery);
  private queryClient = inject(QueryClient);

  private readonly dialog = viewChild.required(HlmDialog);
  private readonly workspaceId = this.routeParams.workspaceId;
  private readonly teamId = this.routeParams.teamId;
  protected readonly chevronIcon = lucideChevronRight;

  readonly newIssueModel = signal<CreateIssueRequest>(
    this.getDefaultNewIssueModel(),
  );

  readonly newIssueForm = form(
    this.newIssueModel,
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

  open() {
    this.resetForm();
    this.dialog().open();
  }

  close() {
    this.dialog().close(undefined, 0);
  }

  private submit() {
    if (this.newIssueForm().invalid() || this.mutation.isPending()) return;

    this.mutation.mutate(this.newIssueForm().value(), {
      onSuccess: (data, vars, onMutateResult, context) => {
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
        this.resetForm();
        this.close();
      },
    });
  }

  private resetForm() {
    this.newIssueModel.set(this.getDefaultNewIssueModel());
    this.newIssueForm().reset();
  }

  private getDefaultNewIssueModel(): CreateIssueRequest {
    return {
      title: '',
      description: '',
      order: 'm',
      statusId: this.defaultStatusId() ?? '',
      priorityLevelId: this.defaultPriorityLevelId(),
      assigneeId: this.defaultAssigneeId(),
      startDate: null,
      dueDate: null,
      projectId: null,
      sprintId: null,
      teamId: this.teamId()!,
      tagIds: [],
      parentIssueId: null,
    };
  }
}
