import { inject, Injectable } from '@angular/core';
import { WorklogMutations } from '@core/mutations';
import { WorkLog } from '@core/types';
import { injectMutation, QueryClient } from '@tanstack/angular-query-experimental';
import { QueryKeys } from '@_shared/worklog/_store/query-keys';

@Injectable({
  providedIn: 'root',
})
export class WorklogPopoverMutations {
  private readonly worklogMutations = inject(WorklogMutations);
  private readonly queryClient = inject(QueryClient);
  private readonly queryKeyStore = inject(QueryKeys);

  private invalidateWorkspaceWorkLogs() {
    return this.queryClient.invalidateQueries({ queryKey: ['workspace-worklogs'] });
  }

  deleteWorklogMutation(closeFn: () => void) {
    return injectMutation(() => {
      const mutation = this.worklogMutations.delete();

      return {
        ...mutation,
        onMutate: (workLogId, context) => {
          const queryKey = this.queryKeyStore.workLogQueryKey();
          const prevWorkLogs = queryKey.length
            ? this.queryClient.getQueryData(queryKey)
            : undefined;

          if (queryKey.length) {
            context.client.setQueryData(queryKey, (old: WorkLog[] = []) =>
              old.filter((workLog) => workLog.id !== workLogId),
            );
          }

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
