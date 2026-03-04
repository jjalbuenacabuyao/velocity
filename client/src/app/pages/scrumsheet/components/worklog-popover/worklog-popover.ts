import { Component, inject } from '@angular/core';
import { WORKLOG_POPOVER_CLOSE, WORKLOG_POPOVER_DATA, WORKLOG_POPOVER_EDIT } from '../../injection-tokens';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { DatePipe } from '@angular/common';
import { MatTooltipModule } from '@angular/material/tooltip';
import { injectMutation, QueryClient } from '@tanstack/angular-query-experimental';
import { WorkLogRepo } from '../../data/work-log-repo';
import { QueryKeys } from '../../store/query-keys';
import { WorkLog } from '../../../../core/types';

@Component({
  selector: 'vel-worklog-popover',
  imports: [MatButtonModule, MatIconModule, DatePipe, MatTooltipModule],
  templateUrl: './worklog-popover.html',
  styleUrl: './worklog-popover.css',
})
export class WorklogPopover {
  readonly event = inject(WORKLOG_POPOVER_DATA);
  readonly close = inject(WORKLOG_POPOVER_CLOSE);
  readonly editWorklog = inject(WORKLOG_POPOVER_EDIT);
  private readonly queryClient = inject(QueryClient);
  private readonly workLogRepo = inject(WorkLogRepo);
  private readonly queryKeyStore = inject(QueryKeys);

  readonly mutation = injectMutation(() => ({
    mutationFn: (workLogId: number) => this.workLogRepo.deleteWorkLog(workLogId),
    onMutate: (variables, context) => {
      const prevWorkLogs = this.queryClient.getQueryData(this.queryKeyStore.workLogQueryKey());
      context.client.setQueryData(this.queryKeyStore.workLogQueryKey(), (old: WorkLog[]) =>
        old.filter((wl) => wl.id !== variables),
      );
      this.close({ action: 'save' });
      return { prevWorkLogs };
    },
    onError: (err, newTodo, onMutateResult, context) => {
      context.client.setQueryData(
        this.queryKeyStore.workLogQueryKey(),
        onMutateResult?.prevWorkLogs,
      );
    },
    onSettled: (data, error, variables, onMutateResult, context) => {
      context.client.invalidateQueries({ queryKey: this.queryKeyStore.workLogQueryKey() });
    },
  }));

  deleteWorkLog() {
    const id = this.event.extendedProps['id'];
    if (!id) return;

    this.mutation.mutate(id);
  }
}
