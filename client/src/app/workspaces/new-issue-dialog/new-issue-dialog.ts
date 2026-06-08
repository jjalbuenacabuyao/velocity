import { ChangeDetectionStrategy, Component, signal, viewChild } from '@angular/core';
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
  ],
  templateUrl: './new-issue-dialog.html',
  styleUrl: './new-issue-dialog.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NewIssueDialog {
  private readonly dialog = viewChild.required(HlmDialog);

  readonly newIssueModel = signal({
    title: '',
    description: '',
    order: 'm',
    statusId: '',
    priorityLevelId: null,
    assigneeId: null,
    startDate: null,
    dueDate: null,
    projectId: null,
    sprintId: '',
    teamId: '',
    tagIds: [],
  });

  readonly newIssueForm = form(this.newIssueModel, (schema) => {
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
  });

  open() {
    this.dialog().open();
  }

  close() {
    this.dialog().close(undefined, 0);
  }
}
