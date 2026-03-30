import { inject, Injectable } from '@angular/core';
import { WorklogRepo } from '@core/services';
import { WorkLog } from '@core/types';
import { injectMutation, QueryClient } from '@tanstack/angular-query-experimental';
import { QueryKeys } from '@_shared/worklog/_store/query-keys';

@Injectable({
  providedIn: 'root',
})
export class WorklogFormMutations {
  private readonly worklogRepo = inject(WorklogRepo);
  private readonly queryClient = inject(QueryClient);
  private readonly queryKeyStore = inject(QueryKeys);

  private invalidateWorkspaceWorkLogs() {
    return this.queryClient.invalidateQueries({ queryKey: ['workspace-worklogs'] });
  }

  addWorklogMutation(closeFn: () => void) {
    return injectMutation(() => ({
      mutationFn: (workLog: Partial<WorkLog>) => this.worklogRepo.createWorkLog(workLog),
      onSuccess: (data, _variables, _onMutateResult, context) => {
        const queryKey = this.queryKeyStore.workLogQueryKey();

        context.client.setQueryData(queryKey, (old: WorkLog[] = []) => [...old, data]);
        closeFn();
      },
      onSettled: (_data, _error, _variables, _onMutateResult, context) => {
        void this.invalidateWorkspaceWorkLogs();
        context.client.invalidateQueries({ queryKey: this.queryKeyStore.workLogQueryKey() });
      },
    }));
  }

  updateWorklogMutation(closeFn: () => void) {
    return injectMutation(() => ({
      mutationFn: ({ id, ...patch }: { id: number } & Partial<WorkLog>) =>
        this.worklogRepo.updateWorkLog(Number(id), patch),
      onMutate: (data, context) => {
        const queryKey = this.queryKeyStore.workLogQueryKey();
        const prevWorkLogs = this.queryClient.getQueryData(queryKey);

        context.client.setQueryData(queryKey, (old: WorkLog[] = []) =>
          old.map((workLog) => (workLog.id === data.id ? data : workLog)),
        );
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
