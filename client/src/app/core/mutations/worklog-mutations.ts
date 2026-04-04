import { inject, Injectable } from '@angular/core';
import { WorklogQueries } from '@core/queries';
import { WorklogRepo } from '@core/services';
import { WorkLog } from '@core/types';
import { mutationOptions, QueryClient } from '@tanstack/angular-query-experimental';

@Injectable({
  providedIn: 'root',
})
export class WorklogMutations {
  private readonly worklogRepo = inject(WorklogRepo);
  private readonly worklogQueries = inject(WorklogQueries);
  private readonly queryClient = inject(QueryClient);

  create() {
    return mutationOptions({
      mutationKey: ['worklogs', 'create'],
      mutationFn: (workLog: Partial<WorkLog>) => this.worklogRepo.createWorkLog(workLog),
      onSuccess: () => this.invalidateWorklogQueries(),
    });
  }

  update() {
    return mutationOptions({
      mutationKey: ['worklogs', 'update'],
      mutationFn: ({ id, ...patch }: { id: number } & Partial<WorkLog>) =>
        this.worklogRepo.updateWorkLog(id, patch),
      onSuccess: () => this.invalidateWorklogQueries(),
    });
  }

  delete() {
    return mutationOptions({
      mutationKey: ['worklogs', 'delete'],
      mutationFn: (workLogId: number) => this.worklogRepo.deleteWorkLog(workLogId),
      onSuccess: () => this.invalidateWorklogQueries(),
    });
  }

  private invalidateWorklogQueries() {
    void this.queryClient.invalidateQueries({
      queryKey: ['worklogs'],
    });

    return this.queryClient.invalidateQueries({
      queryKey: ['workspace-worklogs'],
    });
  }
}
