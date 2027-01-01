import { Component, inject, input } from '@angular/core';
import { injectMutation, injectQuery } from '@tanstack/angular-query';
import { NgIcon } from '@ng-icons/core';
import {
  lucideLayoutTemplate,
  lucidePencil,
  lucidePlus,
} from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { IssueTemplateMutation } from '@core/mutations';
import { IssueTemplateQuery } from '@core/queries';
import { ConfirmDelete } from '@_shared/ui-widgets/confirm-delete/confirm-delete';
import { IssueTemplateDialog } from '../issue-template-dialog/issue-template-dialog';

@Component({
  selector: 'vel-issue-template-settings',
  imports: [
    ConfirmDelete,
    HlmButtonImports,
    HlmSkeletonImports,
    IssueTemplateDialog,
    NgIcon,
  ],
  templateUrl: './issue-template-settings.html',
})
export class IssueTemplateSettings {
  readonly workspaceId = input.required<string>();

  private readonly issueTemplateQuery = inject(IssueTemplateQuery);
  private readonly issueTemplateMutation = inject(IssueTemplateMutation);

  protected readonly icon = lucideLayoutTemplate;
  protected readonly addIcon = lucidePlus;
  protected readonly editIcon = lucidePencil;
  protected readonly skeletonRows = [0, 1];

  protected readonly templatesQuery = injectQuery(() =>
    this.issueTemplateQuery.getIssueTemplates(this.workspaceId()),
  );

  protected readonly deleteMutation = injectMutation(() =>
    this.issueTemplateMutation.delete(this.workspaceId()),
  );
}
