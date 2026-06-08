import { inject, Service } from '@angular/core';
import { IssueRepo } from '../api/issue-repo';
import { CreateIssueRequest } from '../types';
import { mutationOptions } from '@tanstack/angular-query-experimental';

@Service()
export class IssueMutation {
  private issueRepo = inject(IssueRepo);

  readonly keys = {
    create: ['issue', 'create'],
  };

  create(workspaceId: string, issue: CreateIssueRequest) {
    return mutationOptions({
      mutationKey: this.keys.create,
      mutationFn: () => this.issueRepo.createIssue(workspaceId, issue),
    });
  }
}
