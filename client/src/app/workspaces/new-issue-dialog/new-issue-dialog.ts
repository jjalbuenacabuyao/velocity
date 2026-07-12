import {
  ChangeDetectionStrategy,
  Component,
  computed,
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
import { SprintSelection } from '../../libs/ui/sprint-selection/sprint-selection';
import { TagSelection } from '../../libs/ui/tag-selection/tag-selection';
import { TeamSelection } from '../../libs/ui/team-selection/team-selection';
import { lucideChevronRight } from '@ng-icons/lucide';
import { NgIcon } from '@ng-icons/core';
import { IssueMutation } from '../../libs/mutations';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { CreateIssueRequest } from '../../libs/types';
import { IssueQuery } from '../../libs/queries';
import { params } from '@signality/core';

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
    SprintSelection,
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
  readonly defaultSprintId = input<string | null>(null);
  readonly defaultProjectId = input<string | null>(null);

  private issueMutation = inject(IssueMutation);
  private issueQuery = inject(IssueQuery);

  private routeParams = params<{ workspaceId: string; teamId: string }>();

  private readonly dialog = viewChild.required(HlmDialog);
  protected readonly chevronIcon = lucideChevronRight;

  private readonly workspaceId = computed(() => this.routeParams().workspaceId);
  private readonly teamId = computed(() => this.routeParams().teamId);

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
      onSuccess: () => {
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
      statusId: this.defaultStatusId() ?? '',
      priorityLevelId: this.defaultPriorityLevelId(),
      assigneeId: this.defaultAssigneeId(),
      startDate: null,
      dueDate: null,
      projectId: this.defaultProjectId(),
      sprintId: this.defaultSprintId(),
      teamId: this.teamId() ?? '',
      tagIds: [],
      parentIssueId: null,
    };
  }
}
