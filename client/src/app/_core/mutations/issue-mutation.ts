import { inject, Service } from '@angular/core';
import { IssueRepo } from '@core/api/issue-repo';
import {
  CreateIssueRequest,
  Issue,
  IssueChanges,
  IssueFilter,
  IssueListPage,
  UpdateIssueDependenciesRequest,
  UpdateIssueRequest,
} from '@_shared/types';
import {
  InfiniteData,
  mutationOptions,
  MutationObserver,
  QueryClient,
  QueryFilters,
} from '@tanstack/angular-query';
import {
  IssueQuery,
  PriorityLevelQuery,
  StatusQuery,
  SubscriptionQuery,
  UserQuery,
} from '@core/queries';
import { invalidateFavorites } from '@core/queries/favorite-query';
import { invalidateSprintProgress } from '@core/queries/sprint-query';
import {
  apiErrorMessage,
  encodeIssueQueryParams,
  IssueSortRefs,
  withGroupFilter,
  withIssueChanges,
} from '@_shared/utils';
import { TrashMutation } from './trash-mutation';
import { toast } from '@spartan-ng/brain/sonner';
import { placeIssue } from './place-issue';

// Long enough to notice that something typed was not saved.
const UNSAVED_TOAST_DURATION = 15_000;

// The server's limit.
const MAX_ISSUES_PER_UPDATE = 500;

@Service()
export class IssueMutation {
  private readonly trash = inject(TrashMutation);
  private issueRepo = inject(IssueRepo);
  private issueQuery = inject(IssueQuery);
  private subscriptionQuery = inject(SubscriptionQuery);
  private statusQuery = inject(StatusQuery);
  private priorityLevelQuery = inject(PriorityLevelQuery);
  private userQuery = inject(UserQuery);
  private queryClient = inject(QueryClient);
  private updateAbortControllers = new Map<string, AbortController>();

  readonly keys = {
    create: ['issue', 'create'],
    update: ['issue', 'update'],
    updateDependencies: ['issue', 'update-dependencies'],
    delete: ['issue', 'delete'],
    carryOver: ['issue', 'carry-over'],
    move: ['issue', 'move'],
    schedule: ['issue', 'schedule'],
  };

  create(workspaceId: string) {
    return mutationOptions({
      mutationKey: this.keys.create,
      mutationFn: (req: CreateIssueRequest) =>
        this.issueRepo.createIssue(workspaceId, req),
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
            if (!old || data.parentIssueId !== null) return old;
            return [...old, data];
          },
        );

        this.refetchIssues();
      },
      onError: (error) => {
        toast.error('Couldn’t create the issue', {
          description: apiErrorMessage(error),
        });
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
        this.patchIssueLists(issueId, req);

        const previousIssue = await this.patchOpenIssue(issueId, req);
        const previousIssues = await this.getPreviousTeamIssues(teamId);

        this.setTeamIssues(teamId, (issues) => {
          if (!issues) return issues;

          return issues.map((issue) =>
            issue.id === issueId ? withIssueChanges(issue, req) : issue,
          );
        });

        return { previousIssue, previousIssues };
      },
      onSuccess: (_data, req) => {
        toast.dismiss(this.unsavedToastId(issueId, req));
        this.refetchIssues();
        if (req.title !== undefined || req.teamId !== undefined) {
          invalidateFavorites(this.queryClient, workspaceId);
        }
        this.queryClient.invalidateQueries({
          queryKey: this.subscriptionQuery.keys.subscription({
            type: 'issue',
            id: issueId,
          }),
        });
      },
      onError: (error, req, previous) => {
        if (this.isAbortError(error)) return;

        const toastId = this.unsavedToastId(issueId, req);
        toast.error('Couldn’t save the issue', {
          id: toastId,
          description: apiErrorMessage(error),
          duration: UNSAVED_TOAST_DURATION,
          action: {
            label: 'Try again',
            onClick: (event) => {
              // Left to itself, the toast goes a moment later, and takes the
              // next one with it if trying again fails right away.
              event.preventDefault();
              toast.dismiss(toastId);
              this.retryUpdate(workspaceId, issueId, teamId, req);
            },
          },
        });

        const issueKey = this.issueQuery.keys.issue(issueId);
        if (previous?.previousIssue) {
          this.queryClient.setQueryData(issueKey, previous.previousIssue);
        }
        this.queryClient.invalidateQueries({ queryKey: issueKey, exact: true });
        this.restoreTeamIssues(teamId, previous?.previousIssues);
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
      onError: (error, _req, previousIssue) => {
        toast.error('Couldn’t save the dependencies', {
          description: apiErrorMessage(error),
        });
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

  // Makes the same changes to several of a team's issues on the sprint planning
  // page, such as putting them in a sprint, and ranks them if given orders.
  move(workspaceId: string, teamId: string) {
    const place = (from: Issue[], to: Issue[]) => {
      const refs = this.sortRefs(workspaceId);
      from.forEach((issue, index) =>
        placeIssue(this.queryClient, teamId, issue, to[index], refs),
      );
    };

    return mutationOptions({
      mutationKey: this.keys.move,
      // One at a time, so that quick moves of an issue are saved in order.
      scope: { id: 'move-issues' },
      mutationFn: (vars: {
        issues: Issue[];
        changes: IssueChanges;
        orders?: string[];
      }) =>
        this.issueRepo.updateIssues(workspaceId, teamId, {
          issueIds: vars.issues.map((issue) => issue.id),
          ...vars.changes,
          orders: vars.orders,
        }),
      onMutate: async ({ issues, changes, orders }) => {
        await this.queryClient.cancelQueries({
          queryKey: this.issueQuery.keys.teamIssues(teamId),
        });

        const updatedAt = new Date().toISOString();
        const moved = issues.map((issue, index) => ({
          ...withIssueChanges(issue, changes),
          order: orders?.[index] ?? issue.order,
          updatedAt,
        }));
        place(issues, moved);

        return moved;
      },
      onSuccess: (_data, { issues }) => {
        for (const { id } of issues) {
          this.queryClient.invalidateQueries({
            queryKey: this.subscriptionQuery.keys.subscription({
              type: 'issue',
              id,
            }),
          });
        }
      },
      onError: (error, { issues }, moved) => {
        if (moved) place(moved, issues);
        toast.error(apiErrorMessage(error));
      },
      onSettled: () => {
        // Refetching while other moves wait would put their issues back.
        const pending = this.queryClient.isMutating({
          mutationKey: this.keys.move,
        });
        if (pending === 1) this.refetchIssues();
      },
    });
  }

  // Makes the same changes to several issues, which may be in different teams.
  // It counts as a `move`, so that it waits its turn with those and no refetch
  // puts the issues back before it's saved.
  updateMany(workspaceId: string) {
    return mutationOptions({
      mutationKey: this.keys.move,
      scope: { id: 'move-issues' },
      mutationFn: async (vars: { issues: Issue[]; changes: IssueChanges }) => {
        const idsByTeam = new Map<string, string[]>();
        for (const { id, teamId } of vars.issues) {
          idsByTeam.set(teamId, [...(idsByTeam.get(teamId) ?? []), id]);
        }

        for (const [teamId, ids] of idsByTeam) {
          for (let at = 0; at < ids.length; at += MAX_ISSUES_PER_UPDATE) {
            await this.issueRepo.updateIssues(workspaceId, teamId, {
              issueIds: ids.slice(at, at + MAX_ISSUES_PER_UPDATE),
              ...vars.changes,
            });
          }
        }
      },
      onMutate: async ({ issues, changes }) => {
        await this.queryClient.cancelQueries({
          queryKey: ['issue'],
          predicate: ({ queryKey }) =>
            queryKey[3] === 'list' || queryKey[1] === 'sub-issues',
        });

        for (const { id } of issues) this.patchIssueLists(id, changes);
      },
      onSuccess: (_data, { issues }) => {
        for (const { id } of issues) {
          this.queryClient.invalidateQueries({
            queryKey: this.subscriptionQuery.keys.subscription({
              type: 'issue',
              id,
            }),
          });
        }
      },
      onError: (error, { issues, changes }) => {
        const fields = Object.keys(changes) as (keyof IssueChanges)[];
        for (const issue of issues) {
          this.patchIssueLists(issue.id, {
            ...Object.fromEntries(fields.map((field) => [field, issue[field]])),
            milestoneId: issue.milestoneId,
          });
        }
        toast.error('Couldn’t change the issues', {
          description: apiErrorMessage(error),
        });
      },
      onSettled: () => {
        const pending = this.queryClient.isMutating({
          mutationKey: this.keys.move,
        });
        if (pending === 1) this.refetchIssues();
      },
    });
  }

  private sortRefs(workspaceId: string): IssueSortRefs {
    return {
      statuses:
        this.queryClient.getQueryData(
          this.statusQuery.getWorkspaceStatuses(workspaceId).queryKey,
        ) ?? [],
      priorityLevels:
        this.queryClient.getQueryData(
          this.priorityLevelQuery.getWorkspacePriorityLevels(workspaceId)
            .queryKey,
        ) ?? [],
      members:
        this.queryClient.getQueryData(
          this.userQuery.getWorkspaceMembers(workspaceId).queryKey,
        ) ?? [],
    };
  }

  // Moves every issue of one sprint that the filters match into another, the
  // sub-issues too, which would otherwise be left behind unseen.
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
        const pages: string[][] = [];
        let cursor: string | null = null;
        do {
          const page: IssueListPage = await this.issueRepo.getTeamIssuesPage(
            workspaceId,
            teamId,
            {
              ...params,
              subIssues: 'true',
              limit: '100',
              ...(cursor && { cursor }),
            },
          );
          pages.push(page.items.map((issue) => issue.id));
          cursor = page.nextCursor;
        } while (cursor);

        for (const ids of pages.filter((page) => page.length > 0)) {
          await this.issueRepo.updateIssues(workspaceId, teamId, {
            issueIds: ids,
            sprintId: vars.toSprintId,
          });
        }

        return pages.flat().length;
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
        this.updateListsHolding(issueId, (items) =>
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
        invalidateFavorites(this.queryClient, workspaceId);
        this.trash.announce(workspaceId, 'issue', issueId);
        this.refetchIssues(issueId);
      },
      onError: (error, _issueId, previousIssues) => {
        toast.error('Couldn’t delete the issue', {
          description: apiErrorMessage(error),
        });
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
        this.patchIssueLists(vars.id, vars.req);

        const previousIssues = await this.getPreviousTeamIssues(teamId);
        if (!previousIssues) return;

        this.setTeamIssues(teamId, (issues) =>
          issues?.map((issue) =>
            issue.id === vars.id ? withIssueChanges(issue, vars.req) : issue,
          ),
        );

        return previousIssues;
      },
      onSuccess: () => {
        this.refetchIssues();
      },
      onError: (error, _vars, previousIssues) => {
        toast.error('Couldn’t move the issue', {
          description: apiErrorMessage(error),
        });
        this.restoreTeamIssues(teamId, previousIssues);
        this.invalidateScopedIssueQueries(teamId, workspaceId);
      },
    });
  }

  // Gives an issue without dates the day it is due, which takes it from the
  // calendar's list of those to the calendar itself.
  schedule(workspaceId: string) {
    const shown = (...viewModes: string[]): QueryFilters => ({
      type: 'active',
      queryKey: ['issue'],
      predicate: ({ queryKey }) =>
        queryKey[3] === 'list' && viewModes.includes(queryKey[5] as string),
    });

    return mutationOptions({
      mutationKey: this.keys.schedule,
      mutationFn: ({ issue, dueDate }: { issue: Issue; dueDate: string }) =>
        this.issueRepo.updateIssue(workspaceId, issue.id, { dueDate }),
      onMutate: async ({ issue, dueDate }) => {
        await this.queryClient.cancelQueries(
          shown('calendar', 'calendar-undated'),
        );

        this.queryClient.setQueriesData<InfiniteData<IssueListPage>>(
          shown('calendar'),
          (list) =>
            list && {
              ...list,
              pages: list.pages.map((page, index) =>
                index === list.pages.length - 1
                  ? { ...page, items: [...page.items, issue] }
                  : page,
              ),
            },
        );
        this.patchIssueLists(issue.id, { dueDate });
      },
      onError: (error, { issue }) => {
        this.patchIssueLists(issue.id, { dueDate: null });
        toast.error('Couldn’t set the due date', {
          description: apiErrorMessage(error),
        });
      },
      onSettled: () => {
        // Refetching while others are being saved would put those back.
        const pending = this.queryClient.isMutating({
          mutationKey: this.keys.schedule,
        });
        if (pending === 1) this.refetchIssues();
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

  private updateAbortKey(issueId: string, req: UpdateIssueRequest) {
    const fields = Object.keys({ ...req, ...req.customFields });

    return `${issueId}:${fields.sort().join(',')}`;
  }

  // One for each field, so that saving it again takes back the offer to retry
  // an older value.
  private unsavedToastId(issueId: string, req: UpdateIssueRequest) {
    return `unsaved-issue:${this.updateAbortKey(issueId, req)}`;
  }

  private retryUpdate(
    workspaceId: string,
    issueId: string,
    teamId: string | null | undefined,
    req: UpdateIssueRequest,
  ) {
    const options = this.update(workspaceId, issueId, teamId);
    // Failing again shows the toast again.
    new MutationObserver(this.queryClient, options)
      .mutate(req)
      .catch(() => undefined);
  }

  // Patches the issue its own page shows, so that a picker goes back to the
  // saved value if this one is refused. The title and description are left out:
  // putting those back would throw away what was typed.
  private async patchOpenIssue(
    issueId: string,
    { title, description, ...changes }: UpdateIssueRequest,
  ) {
    const queryKey = this.issueQuery.keys.issue(issueId);
    const previous = this.queryClient.getQueryData<Issue>(queryKey);
    if (!previous) return;

    await this.queryClient.cancelQueries({ queryKey, exact: true });
    this.queryClient.setQueryData<Issue>(
      queryKey,
      withIssueChanges(previous, changes),
    );

    return previous;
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

  private patchIssueLists(issueId: string, changes: UpdateIssueRequest) {
    this.updateListsHolding(issueId, (items) =>
      items.map((issue) =>
        issue.id === issueId ? withIssueChanges(issue, changes) : issue,
      ),
    );
  }

  private updateListsHolding(
    issueId: string,
    update: (items: Issue[]) => Issue[],
  ) {
    const queries = this.queryClient
      .getQueryCache()
      .findAll({ queryKey: ['issue'] });

    for (const query of queries) {
      if (query.queryKey[1] === 'sub-issues') {
        const issues = query.state.data as Issue[] | undefined;
        if (issues?.some((issue) => issue.id === issueId)) {
          this.queryClient.setQueryData(query.queryKey, update(issues));
        }
        continue;
      }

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
        if (scope === 'sub-issues') return true;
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
