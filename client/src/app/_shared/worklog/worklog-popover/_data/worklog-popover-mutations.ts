import { inject, Injectable } from '@angular/core';
import { WorklogRepo } from '@core/services';
import { WorkLog } from '@core/types';
import { injectMutation, QueryClient } from '@tanstack/angular-query-experimental';
import { QueryKeys } from '@_shared/worklog/_store/query-keys';

@Injectable({
  providedIn: 'root',
})
export class WorklogPopoverMutations {
  private readonly worklogRepo = inject(WorklogRepo);
  private readonly queryClient = inject(QueryClient);
  private readonly queryKeyStore = inject(QueryKeys);

  private invalidateWorkspaceWorkLogs() {
    return this.queryClient.invalidateQueries({ queryKey: ['workspace-worklogs'] });
  }

  deleteWorklogMutation(closeFn: () => void) {
    return injectMutation(() => ({
      mutationFn: (workLogId: number) => this.worklogRepo.deleteWorkLog(workLogId),
      onMutate: (workLogId, context) => {
        const queryKey = this.queryKeyStore.workLogQueryKey();
        const prevWorkLogs = queryKey.length ? this.queryClient.getQueryData(queryKey) : undefined;

        if (queryKey.length) {
          context.client.setQueryData(queryKey, (old: WorkLog[] = []) =>
            old.filter((workLog) => workLog.id !== workLogId),
          );
        }

        closeFn();
        return { prevWorkLogs, queryKey };
      },
      onError: (_error, _variables, onMutateResult, context) => {
        if (!onMutateResult?.queryKey?.length) return;
        context.client.setQueryData(onMutateResult.queryKey, onMutateResult.prevWorkLogs);
      },
      onSettled: (_data, _error, _variables, onMutateResult, context) => {
        void this.invalidateWorkspaceWorkLogs();

        if (!onMutateResult?.queryKey?.length) return;
        context.client.invalidateQueries({ queryKey: onMutateResult.queryKey });
      },
    }));
  }
}
