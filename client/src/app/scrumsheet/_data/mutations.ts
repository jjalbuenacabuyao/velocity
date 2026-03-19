import { inject, Injectable } from '@angular/core';
import { WorklogRepo } from '@core/services';
import { WorkLog } from '@core/types';
import { injectMutation, QueryClient } from '@tanstack/angular-query-experimental';
import { QueryKeys } from '../_store/query-keys';

@Injectable({
  providedIn: 'root',
})
export class Mutations {
  private readonly worklogRepo = inject(WorklogRepo);
  private readonly queryClient = inject(QueryClient);
  private readonly queryKeyStore = inject(QueryKeys);

  addWorklogMutation(closeFn: () => void) {
    return injectMutation(() => ({
      mutationFn: (workLog: Partial<WorkLog>) => this.worklogRepo.createWorkLog(workLog),
      onSuccess: (data, _variables, _onMutateResult, context) => {
        const prevWorkLogs = this.queryClient.getQueryData(this.queryKeyStore.workLogQueryKey());
        context.client.setQueryData(this.queryKeyStore.workLogQueryKey(), (old: WorkLog[]) => [
          ...old,
          data,
        ]);
        closeFn();
        return { prevWorkLogs };
      },
      onSettled: (_data, _error, _variables, _onMutateResult, context) => {
        context.client.invalidateQueries({ queryKey: this.queryKeyStore.workLogQueryKey() });
      },
    }));
  }

  updateWorklogMutation(closeFn: () => void) {
    return injectMutation(() => ({
      mutationFn: ({ id, ...patch }: { id: number } & Partial<WorkLog>) =>
        this.worklogRepo.updateWorkLog(Number(id), patch),
      onMutate: (data, context) => {
        const prevWorkLogs = this.queryClient.getQueryData(this.queryKeyStore.workLogQueryKey());
        context.client.setQueryData(this.queryKeyStore.workLogQueryKey(), (old: WorkLog[]) =>
          old.map((wl: WorkLog) => (wl.id === data.id ? data : wl)),
        );
        closeFn();
        return { prevWorkLogs };
      },
      onSettled: (_data, _error, _variables, _onMutateResult, context) => {
        context.client.invalidateQueries({ queryKey: this.queryKeyStore.workLogQueryKey() });
      },
    }));
  }
}
