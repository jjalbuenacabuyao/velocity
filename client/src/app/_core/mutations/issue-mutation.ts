import { inject, Service } from '@angular/core';
import { IssueRepo } from '@core/api/issue-repo';
import {
  CreateIssueRequest,
  Issue,
  IssueListPage,
  UpdateIssueDependenciesRequest,
  UpdateIssueRequest,
} from '@_shared/types';
import {
  InfiniteData,
  mutationOptions,
  QueryClient,
} from '@tanstack/angular-query-experimental';
import { IssueQuery } from '@core/queries';
import { compareOrder, generateLexicographicalOrder } from '@_shared/utils';

@Service()
export class IssueMutation {
  private issueRepo = inject(IssueRepo);
  private issueQuery = inject(IssueQuery);
  private queryClient = inject(QueryClient);
  private updateAbortControllers = new Map<string, AbortController>();

  readonly keys = {
    create: ['issue', 'create'],
    update: ['issue', 'update'],
    updateDependencies: ['issue', 'update-dependencies'],
    delete: ['issue', 'delete'],
  };

  create(workspaceId: string) {
    return mutationOptions({
      mutationKey: this.keys.create,
      mutationFn: (req: CreateIssueRequest) =>
        this.issueRepo.createIssue(workspaceId, {
          ...req,
          // Append after the team's last issue.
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
        // The paginated list/summary caches reconcile via the `issue:created`
        // realtime echo (IssueRealtime.upsert), so there's no broad invalidate
        // here — that would refetch every issue query, redundantly with the echo.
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
      onError: (error, _req, previousIssues) => {
        if (this.isAbortError(error)) return;

        this.restoreTeamIssues(teamId, previousIssues);
        // No realtime echo fires on a rejected update, so reconcile the
        // optimistic infinite-cache patch here (scoped, not a broad sweep).
        // The success path relies on the `issue:updated` echo instead.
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
        // The detail issue reconciles via the `issue:updated` echo and the
        // activity feed via `issue:feed-updated`, but the blocked-by/blocking
        // lists (which hold the linked issues) aren't touched by realtime —
        // refresh just those, not the whole ['issue'] tree.
        this.queryClient.invalidateQueries({
          queryKey: this.issueQuery.keys.blockedBy(issueId),
        });
        this.queryClient.invalidateQueries({
          queryKey: this.issueQuery.keys.blocking(issueId),
        });
      },
    });
  }

  delete(workspaceId: string, teamId?: string | null) {
    return mutationOptions({
      mutationKey: this.keys.delete,
      mutationFn: (issueId: string) =>
        this.issueRepo.deleteIssue(workspaceId, issueId),
      onMutate: async (issueId: string) => {
        const previousIssues = await this.getPreviousTeamIssues(teamId);
        if (!previousIssues) return;

        this.setTeamIssues(teamId, (issues) =>
          issues?.filter((issue) => issue.id !== issueId),
        );

        return previousIssues;
      },
      onError: (_error, _issueId, previousIssues) => {
        this.restoreTeamIssues(teamId, previousIssues);
      },
      // The paginated list/summary caches reconcile via the `issue:deleted`
      // realtime echo (IssueRealtime.remove); no broad invalidate needed.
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
      onError: (_error, _vars, previousIssues) => {
        this.restoreTeamIssues(teamId, previousIssues);
        // No echo on a rejected reorder — reconcile the optimistic infinite
        // patch (scoped). The success path relies on the `issue:updated` echo.
        this.invalidateScopedIssueQueries(teamId, workspaceId);
      },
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

  // The paginated list/summary queries (issue-query.ts teamIssuesPage etc.)
  // hold InfiniteData<IssueListPage>, not a flat Issue[] — an optimistic
  // update has to walk every cached issue infinite-query and patch the
  // matching row in place, since there's no single flat array to patch like
  // the legacy team/my-issues cache. On success the `issue:updated` realtime
  // echo reconciles placement; on error the caller's scoped invalidation
  // (invalidateScopedIssueQueries) undoes this best-effort patch.
  private patchInfiniteIssueCaches(issueId: string, patch: Partial<Issue>) {
    const queries = this.queryClient
      .getQueryCache()
      .findAll({ queryKey: ['issue'] });

    for (const query of queries) {
      const data = query.state.data as
        | InfiniteData<IssueListPage>
        | undefined;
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
          items: page.items.map((issue) =>
            issue.id === issueId ? { ...issue, ...patch } : issue,
          ),
        })),
      };

      this.queryClient.setQueryData(query.queryKey, nextData);
    }
  }

  // Reconcile only the paginated list/summary caches for the affected surfaces,
  // mirroring IssueRealtime.invalidatePaginatedTeamQueries/...MyQueries. Used by
  // the update/reorder error paths, where no realtime echo fires to reconcile
  // the optimistic infinite-cache patch. Success paths rely on that echo.
  private invalidateScopedIssueQueries(
    teamId?: string | null,
    workspaceId?: string,
  ) {
    this.queryClient.invalidateQueries({
      predicate: (query) => {
        const [root, scope, id, kind] = query.queryKey;
        if (root !== 'issue') return false;
        if (kind !== 'list' && kind !== 'summary') return false;
        if (scope === 'team' && teamId) return id === teamId;
        if (scope === 'me' && workspaceId) return id === workspaceId;
        return false;
      },
    });
  }

  private isAbortError(error: unknown) {
    return error instanceof Error && error.name === 'AbortError';
  }
}
