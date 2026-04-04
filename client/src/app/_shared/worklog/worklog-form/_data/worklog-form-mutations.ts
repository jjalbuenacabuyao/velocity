import { inject, Injectable } from '@angular/core';
import { WorklogMutations } from '@core/mutations';
import { WorkLog } from '@core/types';
import { injectMutation, QueryClient } from '@tanstack/angular-query-experimental';
import { QueryKeys } from '@_shared/worklog/_store/query-keys';

@Injectable({
  providedIn: 'root',
})
export class WorklogFormMutations {
  private readonly worklogMutations = inject(WorklogMutations);
  private readonly queryClient = inject(QueryClient);
  private readonly queryKeyStore = inject(QueryKeys);

  private invalidateWorkspaceWorkLogs() {
    return this.queryClient.invalidateQueries({ queryKey: ['workspace-worklogs'] });
  }

  addWorklogMutation(closeFn: () => void) {
    return injectMutation(() => {
      const mutation = this.worklogMutations.create();

      return {
        ...mutation,
        onSuccess: (data, variables, onMutateResult, context) => {
          mutation.onSuccess?.(data, variables, onMutateResult, context);
          const queryKey = this.queryKeyStore.workLogQueryKey();

          context.client.setQueryData(queryKey, (old: WorkLog[] = []) => [...old, data]);
          closeFn();
        },
        onSettled: (data, error, variables, onMutateResult, context) => {
          mutation.onSettled?.(data, error, variables, onMutateResult, context);
          void this.invalidateWorkspaceWorkLogs();
          context.client.invalidateQueries({ queryKey: this.queryKeyStore.workLogQueryKey() });
        },
      };
    });
  }

  updateWorklogMutation(closeFn: () => void) {
    return injectMutation(() => {
      const mutation = this.worklogMutations.update();

      return {
        ...mutation,
        onMutate: (data, context) => {
          const queryKey = this.queryKeyStore.workLogQueryKey();
          const prevWorkLogs = this.queryClient.getQueryData(queryKey);

          context.client.setQueryData(queryKey, (old: WorkLog[] = []) =>
            old.map((workLog) => (workLog.id === data.id ? data : workLog)),
          );
          closeFn();

          return { prevWorkLogs, queryKey };
        },
        onError: (error, variables, onMutateResult, context) => {
          mutation.onError?.(error, variables, onMutateResult, context);
          if (!onMutateResult?.queryKey?.length) return;
          context.client.setQueryData(onMutateResult.queryKey, onMutateResult.prevWorkLogs);
        },
        onSettled: (data, error, variables, onMutateResult, context) => {
          mutation.onSettled?.(data, error, variables, onMutateResult, context);
          void this.invalidateWorkspaceWorkLogs();

          if (!onMutateResult?.queryKey?.length) return;
          context.client.invalidateQueries({ queryKey: onMutateResult.queryKey });
        },
      };
    });
  }
}
