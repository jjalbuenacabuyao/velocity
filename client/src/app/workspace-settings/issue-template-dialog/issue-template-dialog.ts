import {
  Component,
  computed,
  inject,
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
import { injectMutation } from '@tanstack/angular-query';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialog, HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { IssueTemplateMutation } from '@core/mutations';
import { IssueTemplate, SaveIssueTemplateRequest } from '@_shared/types';
import { AssigneeSelection } from '@_shared/ui-widgets/assignee-selection/assignee-selection';
import { Editor } from '@_shared/ui-widgets/editor/editor';
import { SlashCommandMenu } from '@_shared/ui-widgets/editor/slash-command-menu/slash-command-menu';
import { LoadError } from '@_shared/ui-widgets/load-error/load-error';
import { PriorityLevelSelection } from '@_shared/ui-widgets/priority-level-selection/priority-level-selection';
import { StatusSelection } from '@_shared/ui-widgets/status-selection/status-selection';
import { TagSelection } from '@_shared/ui-widgets/tag-selection/tag-selection';
import { showFormErrors } from '@_shared/utils/show-form-errors';
import { whitespace } from '@_shared/validators';

// The form has an empty string for no status, as its picker does.
type TemplateModel = Omit<SaveIssueTemplateRequest, 'statusId'> & {
  statusId: string;
};

const EMPTY: TemplateModel = {
  name: '',
  title: '',
  description: '',
  statusId: '',
  priorityLevelId: null,
  assigneeId: null,
  tagIds: [],
};

const BUG_REPORT: TemplateModel = {
  ...EMPTY,
  name: 'Bug report',
  title: 'Bug:',
  description: [
    '<h3>What happened</h3><p><br></p>',
    '<h3>What should have happened</h3><p><br></p>',
    '<h3>Steps to reproduce</h3><ol><li><br></li></ol>',
    '<h3>Browser and device</h3><p><br></p>',
  ].join(''),
};

/** Adds an issue template to the workspace, or changes one. */
@Component({
  selector: 'vel-issue-template-dialog',
  imports: [
    AssigneeSelection,
    Editor,
    FormField,
    FormRoot,
    HlmButtonImports,
    HlmDialogImports,
    HlmFieldImports,
    HlmInputImports,
    HlmSkeletonImports,
    LoadError,
    PriorityLevelSelection,
    SlashCommandMenu,
    StatusSelection,
    TagSelection,
  ],
  templateUrl: './issue-template-dialog.html',
})
export class IssueTemplateDialog {
  readonly workspaceId = input.required<string>();

  private readonly issueTemplateMutation = inject(IssueTemplateMutation);
  private readonly dialog = viewChild.required(HlmDialog);

  protected readonly template = signal<IssueTemplate | null>(null);
  // The pickers show what they are given rather than what the form holds.
  protected readonly starting = signal<TemplateModel>(EMPTY);
  private readonly model = signal<TemplateModel>(EMPTY);

  protected readonly heading = computed(() =>
    this.template() ? 'Edit template' : 'New template',
  );

  protected readonly form = form(
    this.model,
    (schema) => {
      required(schema.name, { message: 'Name is required' });
      whitespace(schema.name, { message: 'Name is required' });
      maxLength(schema.name, 255, { message: 'Name is too long' });
      maxLength(schema.title, 255, { message: 'Title is too long' });
    },
    {
      submission: {
        action: async () => this.save(),
        onInvalid: (form) => showFormErrors(form),
      },
    },
  );

  protected readonly saveMutation = injectMutation(() =>
    this.issueTemplateMutation.save(this.workspaceId(), this.template()?.id),
  );

  open(template: IssueTemplate | null = null) {
    this.template.set(template);
    this.start(
      template
        ? {
            name: template.name,
            title: template.title,
            description: template.description,
            statusId: template.statusId ?? '',
            priorityLevelId: template.priorityLevelId,
            assigneeId: template.assigneeId,
            tagIds: template.tagIds,
          }
        : EMPTY,
    );
  }

  openStarter() {
    this.template.set(null);
    this.start(BUG_REPORT);
  }

  private start(model: TemplateModel) {
    this.starting.set(model);
    this.form().reset({ ...model });
    this.dialog().open();
  }

  private save() {
    if (this.saveMutation.isPending()) return;

    const { statusId, ...template } = this.model();
    this.saveMutation.mutate(
      { ...template, statusId: statusId || null },
      { onSuccess: () => this.dialog().close() },
    );
  }
}
