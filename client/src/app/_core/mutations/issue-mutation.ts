import { inject, Service } from '@angular/core';
import { IssueRepo } from '@core/api/issue-repo';
import {
  CreateIssueRequest,
  Issue,
  IssueFilter,
  IssueListPage,
  UpdateIssueDependenciesRequest,
  UpdateIssueRequest,
} from '@_shared/types';
import {
  InfiniteData,
  mutationOptions,
  QueryClient,
} from '@tanstack/angular-query';
import { IssueQuery, SubscriptionQuery } from '@core/queries';
import { invalidateSprintProgress } from '@core/queries/sprint-query';
import {
  compareOrder,
  encodeIssueQueryParams,
  generateLexicographicalOrder,
  withGroupFilter,
} from '@_shared/utils';

@Service()
export class IssueMutation {
  private issueRepo = inject(IssueRepo);
  private issueQuery = inject(IssueQuery);
  private subscriptionQuery = inject(SubscriptionQuery);
  private queryClient = inject(QueryClient);
  private updateAbortControllers = new Map<string, AbortController>();

  readonly keys = {
    create: ['issue', 'create'],
    update: ['issue', 'update'],
    updateDependencies: ['issue', 'update-dependencies'],
    delete: ['issue', 'delete'],
    carryOver: ['issue', 'carry-over'],
  };

  create(workspaceId: string) {
    return mutationOptions({
      mutationKey: this.keys.create,
      mutationFn: (req: CreateIssueRequest) =>
        this.issueRepo.createIssue(workspaceId, {
          ...req,
          order: generateLexicographicalOrder(
            this.lastTeamIssueOrder(req.teamId),
            null,
          ),
        }),
      onSuccess: (data, vars, _onMutateResult, context) => {
        const issueQueryKey = this.issueQuery.keys.issue(data.id);
        const subIssuesQueryKey = this.issueQuery.keys.subIssues(data.id);
        const teamIssuesQuery = this.issueQuery.keys.teamIssues(vars.teamId);

        context.client.setQueryData(issueQueryKey, (old: Issue | undefined) => {
          if (!old) return old;
          if (old.id !== data.id) return old;
          return data;
        });

        context.client.setQueryData(
          subIssuesQueryKey,
          (old: Issue[] | undefined) => {
            if (!old) return old;
            return old.map((i) => {
              if (i.id !== data.id) return i;
              return data;
            });
          },
        );

        context.client.setQueryData(
          teamIssuesQuery,
          (old: Issue[] | undefined) => {
            if (!old) return old;
            return [...old, data];
          },
        );

        this.refetchIssues();
      },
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
        this.patchInfiniteIssueCaches(issueId, req);

        const previousIssues = await this.getPreviousTeamIssues(teamId);
        if (!previousIssues) return;

        this.setTeamIssues(teamId, (issues) => {
          if (!issues) return issues;

          return issues.map((issue) =>
            issue.id === issueId ? { ...issue, ...req } : issue,
          );
        });

        return previousIssues;
      },
      onSuccess: () => {
        this.refetchIssues();
        this.queryClient.invalidateQueries({
          queryKey: this.subscriptionQuery.keys.subscription({
            type: 'issue',
            id: issueId,
          }),
        });
      },
      onError: (error, _req, previousIssues) => {
        if (this.isAbortError(error)) return;

        this.restoreTeamIssues(teamId, previousIssues);
        this.invalidateScopedIssueQueries(teamId, workspaceId);
      },
    });
  }

  // Dependencies go through the dedicated dependencies endpoint. The optimistic
  // patch updates the single-issue cache so `excludeIds` (self + already-linked)
  // reflects the change immediately; the blocked-by/blocking list queries and
  // the activity feed refresh on settle via the broad `['issue']` invalidation.
  updateDependencies(workspaceId: string, issueId: string) {
    return mutationOptions({
      mutationKey: this.keys.updateDependencies,
      mutationFn: (req: UpdateIssueDependenciesRequest) =>
        this.issueRepo.updateIssueDependencies(workspaceId, issueId, req),
      onMutate: async (req: UpdateIssueDependenciesRequest) => {
        const queryKey = this.issueQuery.keys.issue(issueId);

        await this.queryClient.cancelQueries({ queryKey });
        const previousIssue = this.queryClient.getQueryData<Issue>(queryKey);

        this.queryClient.setQueryData<Issue>(queryKey, (issue) =>
          issue ? { ...issue, ...req } : issue,
        );

        return previousIssue;
      },
      onError: (_error, _req, previousIssue) => {
        if (!previousIssue) return;

        this.queryClient.setQueryData(
          this.issueQuery.keys.issue(issueId),
          previousIssue,
        );
      },
      onSettled: () => {
        this.refetchIssues();
      },
    });
  }

  // Moves every issue of one sprint that the filters match into another.
  carryOver(workspaceId: string, teamId: string) {
    return mutationOptions({
      mutationKey: this.keys.carryOver,
      mutationFn: async (vars: {
        fromSprintId: string;
        toSprintId: string;
        filters: IssueFilter[];
        search: string;
      }) => {
        const params = encodeIssueQueryParams(
          withGroupFilter(vars.filters, 'sprint', vars.fromSprintId),
          vars.search,
        );

        // Read every page before the first move changes what's on them.
        const ids: string[] = [];
        let cursor: string | null = null;
        do {
          const page: IssueListPage = await this.issueRepo.getTeamIssuesPage(
            workspaceId,
            teamId,
            { ...params, limit: '100', ...(cursor && { cursor }) },
          );
          ids.push(...page.items.map((issue) => issue.id));
          cursor = page.nextCursor;
        } while (cursor);

        // One at a time, as each update locks the workspace.
        for (const id of ids) {
          await this.issueRepo.updateIssue(workspaceId, id, {
            sprintId: vars.toSprintId,
          });
        }

        return ids.length;
      },
      onSettled: () => {
        this.refetchIssues();
      },
    });
  }

  delete(workspaceId: string, teamId?: string | null) {
    return mutationOptions({
      mutationKey: this.keys.delete,
      mutationFn: (issueId: string) =>
        this.issueRepo.deleteIssue(workspaceId, issueId),
      onMutate: async (issueId: string) => {
        this.updateFeedsHolding(issueId, (items) =>
          items.filter((issue) => issue.id !== issueId),
        );

        const previousIssues = await this.getPreviousTeamIssues(teamId);
        if (!previousIssues) return;

        this.setTeamIssues(teamId, (issues) =>
          issues?.filter((issue) => issue.id !== issueId),
        );

        return previousIssues;
      },
      onSuccess: (_data, issueId) => {
        this.refetchIssues(issueId);
      },
      onError: (_error, _issueId, previousIssues) => {
        this.restoreTeamIssues(teamId, previousIssues);
        this.invalidateScopedIssueQueries(teamId, workspaceId);
      },
    });
  }

  // Reorder (or move across a group) an arbitrary issue: the id travels in the
  // vars so a single injected mutation can serve any dragged card. The
  // optimistic merge updates the cached issue's `order` (and any group field),
  // so the view — which sorts/regroups off this cache — moves the card at once.
  reorder(workspaceId: string, teamId?: string | null) {
    return mutationOptions({
      mutationFn: (vars: { id: string; req: UpdateIssueRequest }) =>
        this.issueRepo.updateIssue(workspaceId, vars.id, vars.req),
      onMutate: async (vars: { id: string; req: UpdateIssueRequest }) => {
        this.patchInfiniteIssueCaches(vars.id, vars.req);

        const previousIssues = await this.getPreviousTeamIssues(teamId);
        if (!previousIssues) return;

        this.setTeamIssues(teamId, (issues) =>
          issues?.map((issue) =>
            issue.id === vars.id ? { ...issue, ...vars.req } : issue,
          ),
        );

        return previousIssues;
      },
      onSuccess: () => {
        this.refetchIssues();
      },
      onError: (_error, _vars, previousIssues) => {
        this.restoreTeamIssues(teamId, previousIssues);
        this.invalidateScopedIssueQueries(teamId, workspaceId);
      },
    });
  }

  private refetchIssues(deletedIssueId?: string) {
    invalidateSprintProgress(this.queryClient);
    this.queryClient.invalidateQueries({
      queryKey: ['issue'],
      predicate: (query) =>
        deletedIssueId === undefined ||
        !query.queryKey.includes(deletedIssueId),
    });
  }

  private lastTeamIssueOrder(teamId: string): string | null {
    const issues = this.queryClient.getQueryData<Issue[]>(
      this.issueQuery.keys.teamIssues(teamId),
    );
    if (!issues || issues.length === 0) return null;

    return issues.reduce(
      (max, issue) => (compareOrder(issue.order, max) > 0 ? issue.order : max),
      issues[0].order,
    );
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

    this.queryClient.setQueryData<Issue[]>(
      this.issueQuery.keys.teamIssues(teamId),
      updater,
    );
  }

  private restoreTeamIssues(
    teamId: string | null | undefined,
    issues: Issue[] | undefined,
  ) {
    if (!teamId || !issues) return;

    this.queryClient.setQueryData(
      this.issueQuery.keys.teamIssues(teamId),
      issues,
    );
  }

  private patchInfiniteIssueCaches(issueId: string, patch: Partial<Issue>) {
    this.updateFeedsHolding(issueId, (items) =>
      items.map((issue) =>
        issue.id === issueId ? { ...issue, ...patch } : issue,
      ),
    );
  }

  private updateFeedsHolding(
    issueId: string,
    update: (items: Issue[]) => Issue[],
  ) {
    const queries = this.queryClient
      .getQueryCache()
      .findAll({ queryKey: ['issue'] });

    for (const query of queries) {
      const data = query.state.data as InfiniteData<IssueListPage> | undefined;
      if (!data?.pages) continue;
      if (
        !data.pages.some((page) =>
          page.items.some((issue) => issue.id === issueId),
        )
      ) {
        continue;
      }

      const nextData: InfiniteData<IssueListPage> = {
        ...data,
        pages: data.pages.map((page) => ({
          ...page,
          items: update(page.items),
        })),
      };

      this.queryClient.setQueryData(query.queryKey, nextData);
    }
  }

  private invalidateScopedIssueQueries(
    teamId?: string | null,
    workspaceId?: string,
  ) {
    this.queryClient.invalidateQueries({
      predicate: (query) => {
        const [root, scope, id, kind] = query.queryKey;
        if (root !== 'issue') return false;
        if (kind !== 'list' && kind !== 'summary') return false;
        if (scope === 'project') return true;
        if (scope === 'team') return !teamId || id === teamId;
        if (scope === 'me' && workspaceId) return id === workspaceId;
        return false;
      },
    });
  }

  private isAbortError(error: unknown) {
    return error instanceof Error && error.name === 'AbortError';
  }
}
