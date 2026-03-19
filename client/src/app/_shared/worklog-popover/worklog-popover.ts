import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { WorklogRepo } from '@core/services/worklog-repo';
import { WorkLog } from '@core/types';
import { injectMutation, QueryClient } from '@tanstack/angular-query-experimental';
import {
  WORKLOG_POPOVER_CLOSE,
  WORKLOG_POPOVER_DATA,
  WORKLOG_POPOVER_EDIT,
} from '../../scrumsheet/injection-tokens';
import { QueryKeys } from '../../scrumsheet/_store/query-keys';

@Component({
  selector: 'vel-worklog-popover',
  imports: [MatButtonModule, MatIconModule, DatePipe, MatTooltipModule],
  templateUrl: './worklog-popover.html',
  styleUrl: './worklog-popover.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorklogPopover {
  readonly event = inject(WORKLOG_POPOVER_DATA);
  readonly close = inject(WORKLOG_POPOVER_CLOSE);
  readonly editWorklog = inject(WORKLOG_POPOVER_EDIT, { optional: true });
  private readonly queryClient = inject(QueryClient);
  private readonly workLogRepo = inject(WorklogRepo);
  private readonly queryKeyStore = inject(QueryKeys);

  readonly mutation = injectMutation(() => ({
    mutationFn: (workLogId: number) => this.workLogRepo.deleteWorkLog(workLogId),
    onMutate: (variables, context) => {
      const queryKey = this.queryKeyStore.workLogQueryKey();
      const prevWorkLogs = queryKey.length ? this.queryClient.getQueryData(queryKey) : undefined;

      if (queryKey.length) {
        context.client.setQueryData(queryKey, (old: WorkLog[] = []) =>
          old.filter((workLog) => workLog.id !== variables),
        );
      }

      this.close({ action: 'save' });
      return { prevWorkLogs, queryKey };
    },
    onError: (_error, _variables, onMutateResult, context) => {
      if (!onMutateResult?.queryKey?.length) return;

      context.client.setQueryData(onMutateResult.queryKey, onMutateResult.prevWorkLogs);
    },
    onSettled: (_data, _error, _variables, onMutateResult, context) => {
      if (!onMutateResult?.queryKey?.length) return;

      context.client.invalidateQueries({ queryKey: onMutateResult.queryKey });
    },
  }));

  deleteWorkLog() {
    const id = this.event.extendedProps['id'];
    if (!id) return;

    this.mutation.mutate(id);
  }
}
