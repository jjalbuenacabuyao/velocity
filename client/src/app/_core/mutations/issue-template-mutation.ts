import { inject, Service } from '@angular/core';
import { mutationOptions } from '@tanstack/angular-query';
import { toast } from '@spartan-ng/brain/sonner';
import { IssueTemplateRepo } from '@core/api/issue-template-repo';
import { IssueTemplateQuery } from '@core/queries';
import { SaveIssueTemplateRequest } from '@_shared/types';
import { apiErrorMessage } from '@_shared/utils';

@Service()
export class IssueTemplateMutation {
  private readonly issueTemplateRepo = inject(IssueTemplateRepo);
  private readonly issueTemplateQuery = inject(IssueTemplateQuery);

  /** Changes the template with that ID, or else adds one. */
  save(workspaceId: string, templateId?: string) {
    return mutationOptions({
      mutationFn: (req: SaveIssueTemplateRequest) =>
        templateId
          ? this.issueTemplateRepo.updateIssueTemplate(
              workspaceId,
              templateId,
              req,
            )
          : this.issueTemplateRepo.createIssueTemplate(workspaceId, req),
      onError: (error) => toast.error(apiErrorMessage(error)),
      onSuccess: (_data, _req, _result, context) =>
        context.client.invalidateQueries({ queryKey: this.key(workspaceId) }),
    });
  }

  delete(workspaceId: string) {
    return mutationOptions({
      mutationFn: (templateId: string) =>
        this.issueTemplateRepo.deleteIssueTemplate(workspaceId, templateId),
      onError: (error) => toast.error(apiErrorMessage(error)),
      onSuccess: (_data, _req, _result, context) =>
        context.client.invalidateQueries({ queryKey: this.key(workspaceId) }),
    });
  }

  private key(workspaceId: string) {
    return this.issueTemplateQuery.keys.issueTemplates(workspaceId);
  }
}
