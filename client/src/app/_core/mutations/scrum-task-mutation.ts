import { inject, Service } from '@angular/core';
import { mutationOptions, QueryClient } from '@tanstack/angular-query';
import { toast } from '@spartan-ng/brain/sonner';
import { ScrumsheetRepo } from '@core/api/scrumsheet-repo';
import { IssueQuery, ScrumsheetQuery } from '@core/queries';
import {
  ChangeScope,
  CreateScrumSeriesRequest,
  CreateScrumTaskRequest,
  ScrumTask,
  UpdateScrumDayRequest,
  UpdateScrumSeriesRequest,
} from '@_shared/types';
import { apiErrorMessage } from '@_shared/utils';

/** For a repeating task, which of its days. A task of its own is only one. */
type ScrumTaskChange = { task: ScrumTask; scope?: ChangeScope };

/** Writes to the signed-in user's own scrumsheet, the only one they can edit. */
@Service()
export class ScrumTaskMutation {
  private readonly scrumsheetRepo = inject(ScrumsheetRepo);
  private readonly scrumsheetQuery = inject(ScrumsheetQuery);
  private readonly issueQuery = inject(IssueQuery);

  readonly keys = {
    create: ['scrum-task', 'create'],
    createSeries: ['scrum-task', 'create-series'],
    update: ['scrum-task', 'update'],
    delete: ['scrum-task', 'delete'],
  };

  create(workspaceId: string, userId: string) {
    return mutationOptions({
      mutationKey: this.keys.create,
      mutationFn: (req: CreateScrumTaskRequest) =>
        this.scrumsheetRepo.createTask(workspaceId, req),
      onSuccess: (task, vars, onMutateResult, context) =>
        this.add(context.client, workspaceId, userId, task),
      onError: (error) => {
        toast.error(apiErrorMessage(error));
      },
      onSettled: (data, error, vars, onMutateResult, context) => {
        void this.refetch(context.client, workspaceId, userId);
      },
    });
  }

  /** Adds a repeating task. The days after its first come with the refetch. */
  createSeries(workspaceId: string, userId: string) {
    return mutationOptions({
      mutationKey: this.keys.createSeries,
      mutationFn: (req: CreateScrumSeriesRequest) =>
        this.scrumsheetRepo.createSeries(workspaceId, req),
      onSuccess: (task, { taskId }, onMutateResult, context) => {
        if (!taskId) this.add(context.client, workspaceId, userId, task);
      },
      onError: (error) => {
        toast.error(apiErrorMessage(error));
      },
      onSettled: (data, error, vars, onMutateResult, context) => {
        void this.refetch(context.client, workspaceId, userId);
      },
    });
  }

  update(workspaceId: string, userId: string) {
    return mutationOptions({
      mutationKey: this.keys.update,
      mutationFn: ({
        task: { id, series },
        scope = 'one',
        req,
      }: ScrumTaskChange & {
        req: UpdateScrumDayRequest | UpdateScrumSeriesRequest;
      }) =>
        series
          ? this.scrumsheetRepo.updateDay(workspaceId, series, scope, req)
          : this.scrumsheetRepo.updateTask(workspaceId, id, req),
      onMutate: ({ task: { id }, req }, context) => {
        // The titles of newly linked issues come back with the response, and
        // the days after this one with the refetch.
        const { issueIds, ...fields } = req;

        return this.change(context.client, workspaceId, userId, (tasks) =>
          tasks.map((task) => (task.id === id ? { ...task, ...fields } : task)),
        );
      },
      onError: (error, vars, onMutateResult) => {
        toast.error(apiErrorMessage(error));
        onMutateResult?.undo();
      },
      onSettled: (data, error, vars, onMutateResult, context) =>
        this.refetch(context.client, workspaceId, userId),
    });
  }

  delete(workspaceId: string, userId: string) {
    return mutationOptions({
      mutationKey: this.keys.delete,
      mutationFn: ({ task: { id, series }, scope = 'one' }: ScrumTaskChange) =>
        series
          ? this.scrumsheetRepo.deleteDay(workspaceId, series, scope)
          : this.scrumsheetRepo.deleteTask(workspaceId, id),
      onMutate: ({ task: { id, series }, scope }, context) =>
        this.change(context.client, workspaceId, userId, (tasks) =>
          tasks.filter(
            (task) =>
              task.id !== id &&
              !(
                scope === 'later' &&
                task.series?.id === series?.id &&
                task.series!.occursOn >= series!.occursOn
              ),
          ),
        ),
      onError: (error, vars, onMutateResult) => {
        toast.error(apiErrorMessage(error));
        onMutateResult?.undo();
      },
      onSettled: (data, error, vars, onMutateResult, context) =>
        this.refetch(context.client, workspaceId, userId),
    });
  }

  private add(
    client: QueryClient,
    workspaceId: string,
    userId: string,
    task: ScrumTask,
  ) {
    const queryKey = this.scrumsheetQuery.keys.sheet(workspaceId, userId);
    for (const [key, tasks] of client.getQueriesData<ScrumTask[]>({
      queryKey,
    })) {
      const [from, to] = key
        .slice(queryKey.length)
        .map((at) => +new Date(at as string));
      const isShown =
        Date.parse(task.startsAt) < to && Date.parse(task.endsAt) > from;
      if (tasks && isShown) client.setQueryData(key, [...tasks, task]);
    }
  }

  private async change(
    client: QueryClient,
    workspaceId: string,
    userId: string,
    update: (tasks: ScrumTask[]) => ScrumTask[],
  ) {
    const queryKey = this.scrumsheetQuery.keys.sheet(workspaceId, userId);
    await client.cancelQueries({ queryKey });
    const previous = client.getQueriesData<ScrumTask[]>({ queryKey });
    client.setQueriesData<ScrumTask[]>({ queryKey }, (tasks) =>
      tasks ? update(tasks) : tasks,
    );

    return {
      undo: () => {
        for (const [key, tasks] of previous) client.setQueryData(key, tasks);
      },
    };
  }

  // A later change still in flight would be undone on screen by this answer.
  private async refetch(
    client: QueryClient,
    workspaceId: string,
    userId: string,
  ) {
    if (client.isMutating({ mutationKey: ['scrum-task'] }) > 1) return;

    void client.invalidateQueries({
      queryKey: this.issueQuery.keys.timesSpent,
    });
    await client.invalidateQueries({
      queryKey: this.scrumsheetQuery.keys.sheet(workspaceId, userId),
    });
  }
}
