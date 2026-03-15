import { inject, Injectable, WritableSignal } from '@angular/core';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { IssueRepo } from '@core/services';
import { MinimalIssue, UpdateIssueRequest, User } from '@core/types';
import { QueryKeys } from '../_store/query-keys';

@Injectable({
  providedIn: 'root',
})
export class Mutations {
  private readonly issueRepo = inject(IssueRepo);
  private readonly queryKeys = inject(QueryKeys);

  private get issuesQueryKey() {
    return this.queryKeys.issuesQueryKey();
  }

  private updateCachedIssues(
    context: {
      client: {
        getQueryData<T>(queryKey: readonly unknown[]): T | undefined;
        setQueryData<T>(queryKey: readonly unknown[], data: T | undefined): void;
      };
    },
    issueId: number,
    updater: (issue: MinimalIssue) => MinimalIssue,
  ) {
    const previousIssues = context.client.getQueryData<MinimalIssue[]>(this.issuesQueryKey);
    const updatedIssues = previousIssues?.map((issue) =>
      issue.id === issueId ? updater(issue) : issue,
    );

    context.client.setQueryData(this.issuesQueryKey, updatedIssues);

    return previousIssues;
  }

  statusMutation(issueId: () => number) {
    return injectMutation(() => ({
      mutationFn: ({ req }: { req: UpdateIssueRequest }) =>
        this.issueRepo.updateIssue(issueId(), req),
      onMutate: ({ req }, context) =>
        this.updateCachedIssues(context, issueId(), (issue) => ({
          ...issue,
          statusId: req.statusId ?? issue.statusId,
        })),
      onSettled: (_data, _error, _variables, _onMutateResult, context) => {
        context.client.invalidateQueries({ queryKey: this.issuesQueryKey });
      },
    }));
  }

  priorityLevelMutation(issueId: () => number) {
    return injectMutation(() => ({
      mutationFn: ({ req }: { req: UpdateIssueRequest }) =>
        this.issueRepo.updateIssue(issueId(), req),
      onMutate: ({ req }, context) =>
        this.updateCachedIssues(context, issueId(), (issue) => ({
          ...issue,
          priorityLevelId: req.priorityLevelId ?? issue.priorityLevelId,
        })),
      onSettled: (_data, _error, _variables, _onMutateResult, context) => {
        context.client.invalidateQueries({ queryKey: this.issuesQueryKey });
      },
    }));
  }

  dateMutation(issueId: () => number, type: () => 'start' | 'end') {
    return injectMutation(() => ({
      mutationFn: ({ req }: { req: UpdateIssueRequest }) =>
        this.issueRepo.updateIssue(issueId(), req),
      onMutate: ({ req }, context) => {
        const field = type() === 'start' ? 'startDate' : 'endDate';
        const nextValue = req[field];

        return this.updateCachedIssues(context, issueId(), (issue) => ({
          ...issue,
          [field]: nextValue === undefined ? issue[field] : nextValue,
        }));
      },
      onSettled: (_data, _error, _variables, _onMutateResult, context) => {
        context.client.invalidateQueries({ queryKey: this.issuesQueryKey });
      },
    }));
  }

  tagMutation(issueId: () => number, currentTagIds: WritableSignal<number[]>) {
    return injectMutation(() => ({
      mutationFn: ({ req }: { req: UpdateIssueRequest }) =>
        this.issueRepo.updateIssue(issueId(), req),
      onMutate: ({ req }, context) => {
        const previousTagIds = currentTagIds();
        const previousIssues = this.updateCachedIssues(context, issueId(), (issue) => ({
          ...issue,
          tagIds: req.tagIds === undefined ? issue.tagIds : [...req.tagIds],
        }));

        currentTagIds.set([...(req.tagIds ?? [])]);

        return {
          previousIssues,
          previousTagIds,
        };
      },
      onError: (_error, _variables, rollbackState, context) => {
        if (!rollbackState) return;

        currentTagIds.set(rollbackState.previousTagIds);
        context.client.setQueryData(this.issuesQueryKey, rollbackState.previousIssues);
      },
      onSettled: (_data, _error, _variables, _onMutateResult, context) => {
        context.client.invalidateQueries({ queryKey: this.issuesQueryKey });
      },
    }));
  }

  assigneeMutation(
    issueId: () => number,
    currentAssigneeIds: WritableSignal<number[]>,
    availableAssignees: () => User[],
  ) {
    return injectMutation(() => ({
      mutationFn: ({ req }: { req: UpdateIssueRequest }) =>
        this.issueRepo.updateIssue(issueId(), req),
      onMutate: ({ req }, context) => {
        const previousAssigneeIds = currentAssigneeIds();
        const nextAssigneeIds = [...(req.assigneeIds ?? [])];
        const nextAssignees = availableAssignees().filter((assignee) =>
          nextAssigneeIds.includes(assignee.id),
        );
        const previousIssues = this.updateCachedIssues(context, issueId(), (issue) => ({
          ...issue,
          assignees: nextAssignees,
        }));

        currentAssigneeIds.set(nextAssigneeIds);

        return {
          previousIssues,
          previousAssigneeIds,
        };
      },
      onError: (_error, _variables, rollbackState, context) => {
        if (!rollbackState) return;

        currentAssigneeIds.set(rollbackState.previousAssigneeIds);
        context.client.setQueryData(this.issuesQueryKey, rollbackState.previousIssues);
      },
      onSettled: (_data, _error, _variables, _onMutateResult, context) => {
        context.client.invalidateQueries({ queryKey: this.issuesQueryKey });
      },
    }));
  }

  deleteMutation(issueId: () => number) {
    return injectMutation(() => ({
      mutationFn: ({ projectId }: { projectId: number }) =>
        this.issueRepo.deleteIssue(issueId(), projectId),
      onMutate: (_variables, context) => {
        const previousIssues = context.client.getQueryData<MinimalIssue[]>(this.issuesQueryKey);
        const updatedIssues = previousIssues?.filter((issue) => issue.id !== issueId());

        context.client.setQueryData(this.issuesQueryKey, updatedIssues);

        return {
          previousIssues,
        };
      },
      onError: (_error, _variables, rollbackState, context) => {
        if (!rollbackState) return;

        context.client.setQueryData(this.issuesQueryKey, rollbackState.previousIssues);
      },
      onSettled: (_data, _error, _variables, _onMutateResult, context) => {
        context.client.invalidateQueries({ queryKey: this.issuesQueryKey });
      },
    }));
  }
}
