import { inject, Service } from '@angular/core';
import { IssueRepo } from '../api/issue-repo';
import { CreateIssueRequest, Issue, UpdateIssueRequest } from '../types';
import { mutationOptions, QueryClient } from '@tanstack/angular-query-experimental';
import { IssueQuery } from '../queries';

@Service()
export class IssueMutation {
  private issueRepo = inject(IssueRepo);
  private issueQuery = inject(IssueQuery);
  private queryClient = inject(QueryClient);
  private updateAbortControllers = new Map<string, AbortController>();

  readonly keys = {
    create: ['issue', 'create'],
    update: ['issue', 'update'],
  };

  create(workspaceId: string) {
    return mutationOptions({
      mutationKey: this.keys.create,
      mutationFn: (req: CreateIssueRequest) => this.issueRepo.createIssue(workspaceId, req),
    });
  }

  updateIssue(workspaceId: string, issueId: string, teamId?: string | null) {
    return mutationOptions({
      mutationKey: this.keys.update,
      mutationFn: async (req: UpdateIssueRequest) => {
        const abortKey = this.updateAbortKey(issueId, req);
        const abortController = new AbortController();

        this.updateAbortControllers.get(abortKey)?.abort();
        this.updateAbortControllers.set(abortKey, abortController);

        try {
          return await this.issueRepo.updateIssue(
            workspaceId,
            issueId,
            req,
            abortController.signal,
          );
        } finally {
          if (this.updateAbortControllers.get(abortKey) === abortController) {
            this.updateAbortControllers.delete(abortKey);
          }
        }
      },
      onMutate: async (req: UpdateIssueRequest) => {
        if (!teamId) return;

        const queryKey = this.issueQuery.keys.teamIssues(teamId);

        await this.queryClient.cancelQueries({ queryKey });

        const previousIssues = this.queryClient.getQueryData<Issue[]>(queryKey);
        if (!previousIssues) return;

        this.queryClient.setQueryData<Issue[]>(queryKey, (issues) => {
          if (!issues) return issues;

          return issues.map((issue) => (issue.id === issueId ? { ...issue, ...req } : issue));
        });

        return { queryKey, previousIssues };
      },
      onError: (error, _req, context) => {
        if (isAbortError(error)) return;
        if (!context?.previousIssues) return;

        this.queryClient.setQueryData(context.queryKey, context.previousIssues);
      },
      onSettled: (_data, error) => {
        if (isAbortError(error)) return;
        if (!teamId) return;

        this.queryClient.invalidateQueries({
          queryKey: this.issueQuery.keys.teamIssues(teamId),
        });
      },
    });
  }

  private updateAbortKey(issueId: string, req: UpdateIssueRequest) {
    return `${issueId}:${Object.keys(req).sort().join(',')}`;
  }
}

function isAbortError(error: unknown) {
  return error instanceof Error && error.name === 'AbortError';
}
