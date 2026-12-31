import { inject, Service } from '@angular/core';
import { mutationOptions, QueryClient } from '@tanstack/angular-query';
import { toast } from '@spartan-ng/brain/sonner';
import { ScrumsheetRepo } from '@core/api/scrumsheet-repo';
import { ScrumsheetQuery } from '@core/queries';
import {
  CreateScrumTaskRequest,
  ScrumTask,
  UpdateScrumTaskRequest,
} from '@_shared/types';
import { apiErrorMessage } from '@_shared/utils';

/** Writes to the signed-in user's own scrumsheet, the only one they can edit. */
@Service()
export class ScrumTaskMutation {
  private readonly scrumsheetRepo = inject(ScrumsheetRepo);
  private readonly scrumsheetQuery = inject(ScrumsheetQuery);

  readonly keys = {
    create: ['scrum-task', 'create'],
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

  update(workspaceId: string, userId: string) {
    return mutationOptions({
      mutationKey: this.keys.update,
      mutationFn: ({ id, req }: { id: string; req: UpdateScrumTaskRequest }) =>
        this.scrumsheetRepo.updateTask(workspaceId, id, req),
      onMutate: ({ id, req }, context) => {
        // The titles of newly linked issues come back with the response.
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
      mutationFn: (id: string) =>
        this.scrumsheetRepo.deleteTask(workspaceId, id),
      onMutate: (id, context) =>
        this.change(context.client, workspaceId, userId, (tasks) =>
          tasks.filter((task) => task.id !== id),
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

    await client.invalidateQueries({
      queryKey: this.scrumsheetQuery.keys.sheet(workspaceId, userId),
    });
  }
}
