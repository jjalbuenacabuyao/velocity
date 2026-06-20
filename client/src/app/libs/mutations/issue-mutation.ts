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
    delete: ['issue', 'delete'],
  };

  create(workspaceId: string) {
    return mutationOptions({
      mutationKey: this.keys.create,
      mutationFn: (req: CreateIssueRequest) => this.issueRepo.createIssue(workspaceId, req),
    });
  }

  update(workspaceId: string, issueId: string, teamId?: string | null) {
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
        const previousIssues = await this.getPreviousTeamIssues(teamId);
        if (!previousIssues) return;

        this.setTeamIssues(teamId, (issues) => {
          if (!issues) return issues;

          return issues.map((issue) => (issue.id === issueId ? { ...issue, ...req } : issue));
        });

        return previousIssues;
      },
      onError: (error, _req, previousIssues) => {
        if (this.isAbortError(error)) return;

        this.restoreTeamIssues(teamId, previousIssues);
      },
      onSettled: (_data, error) => {
        if (this.isAbortError(error)) return;

        this.invalidateTeamIssues(teamId);
      },
    });
  }

  delete(workspaceId: string, teamId?: string | null) {
    return mutationOptions({
      mutationKey: this.keys.delete,
      mutationFn: (issueId: string) => this.issueRepo.deleteIssue(workspaceId, issueId),
      onMutate: async (issueId: string) => {
        const previousIssues = await this.getPreviousTeamIssues(teamId);
        if (!previousIssues) return;

        this.setTeamIssues(teamId, (issues) => issues?.filter((issue) => issue.id !== issueId));

        return previousIssues;
      },
      onError: (_error, _issueId, previousIssues) => {
        this.restoreTeamIssues(teamId, previousIssues);
      },
      onSuccess: () => {
        this.invalidateTeamIssues(teamId);
      },
    });
  }

  private updateAbortKey(issueId: string, req: UpdateIssueRequest) {
    return `${issueId}:${Object.keys(req).sort().join(',')}`;
  }

  private async getPreviousTeamIssues(teamId?: string | null) {
    if (!teamId) return;

    const queryKey = this.issueQuery.keys.teamIssues(teamId);

    await this.queryClient.cancelQueries({ queryKey });

    return this.queryClient.getQueryData<Issue[]>(queryKey);
  }

  private setTeamIssues(
    teamId: string | null | undefined,
    updater: (issues: Issue[] | undefined) => Issue[] | undefined,
  ) {
    if (!teamId) return;

    this.queryClient.setQueryData<Issue[]>(this.issueQuery.keys.teamIssues(teamId), updater);
  }

  private restoreTeamIssues(teamId: string | null | undefined, issues: Issue[] | undefined) {
    if (!teamId || !issues) return;

    this.queryClient.setQueryData(this.issueQuery.keys.teamIssues(teamId), issues);
  }

  private invalidateTeamIssues(teamId?: string | null) {
    if (!teamId) return;

    this.queryClient.invalidateQueries({
      queryKey: this.issueQuery.keys.teamIssues(teamId),
    });
  }

  private isAbortError(error: unknown) {
    return error instanceof Error && error.name === 'AbortError';
  }
}
