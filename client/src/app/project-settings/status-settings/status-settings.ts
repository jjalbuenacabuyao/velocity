import { ChangeDetectionStrategy, Component, computed, inject, Injector } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { SectionHeader } from '../section-header/section-header';
import { Queries } from '../_data/queries';
import { Mutations } from '../_data/mutations';
import { MatDialog } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatOptgroup } from '@angular/material/core';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatOption, MatSelect } from '@angular/material/select';
import { QueryClient, injectMutation, injectQuery } from '@tanstack/angular-query-experimental';
import {
  CdkDrag,
  CdkDragDrop,
  CdkDragHandle,
  CdkDragPlaceholder,
  CdkDropList,
  moveItemInArray,
} from '@angular/cdk/drag-drop';
import { StatusType } from '@core/constants';
import { StatusQueries } from '@core/queries';
import { Status } from '@core/types';
import { WorkspaceStore } from '@core/store';
import { generateLexicographicalOrder } from '@_shared/lexicographical-order-generator';
import { StatusDialogForm } from '../status-dialog-form/status-dialog-form';
import { DeleteConfirmationDialog } from '../delete-confirmation-dialog/delete-confirmation-dialog';

type StatusGroup = {
  type: StatusType;
  label: string;
  statuses: Status[];
};

@Component({
  selector: 'vel-status-settings',
  imports: [
    SectionHeader,
    MatButtonModule,
    MatIconModule,
    MatListModule,
    MatFormField,
    MatLabel,
    MatSelect,
    MatOption,
    MatOptgroup,
    CdkDropList,
    CdkDrag,
    CdkDragHandle,
    CdkDragPlaceholder,
  ],
  templateUrl: './status-settings.html',
  styleUrl: './status-settings.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusSettings {
  protected readonly StatusType = StatusType;

  private readonly route = inject(ActivatedRoute);
  private readonly queries = inject(Queries);
  private readonly mutations = inject(Mutations);
  private readonly queryClient = inject(QueryClient);
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);
  private readonly statusQueries = inject(StatusQueries);
  private readonly workspaceStore = inject(WorkspaceStore);

  private readonly projectId = Number(this.route.snapshot.paramMap.get('projectId'));
  protected readonly statusTypes = [
    StatusType.Backlog,
    StatusType.InProgress,
    StatusType.Completed,
    StatusType.OnHold,
    StatusType.Cancelled,
  ];
  protected readonly statusTypeLabels: Record<StatusType, string> = {
    [StatusType.Backlog]: 'Backlog',
    [StatusType.InProgress]: 'In Progress',
    [StatusType.Completed]: 'Completed',
    [StatusType.OnHold]: 'On Hold',
    [StatusType.Cancelled]: 'Cancelled',
  };

  private readonly statusQuery = injectQuery(() => this.queries.statusesQuery(this.projectId));
  readonly statuses = computed(() => {
    const data = this.statusQuery.data();
    return data ?? [];
  });
  readonly statusGroups = computed<StatusGroup[]>(() =>
    this.statusTypes.map((type) => ({
      type,
      label: this.statusTypeLabels[type],
      statuses: this.statuses().filter((status) => status.type === type),
    })),
  );
  readonly defaultStatusId = computed(
    () => this.workspaceStore.getWorkspaceProjectById(this.projectId)?.defaultStatusId ?? null,
  );
  readonly defaultPriorityLevelId = computed(
    () =>
      this.workspaceStore.getWorkspaceProjectById(this.projectId)?.defaultPriorityLevelId ?? null,
  );
  readonly updateDefaultStatusMutation = injectMutation(() =>
    this.mutations.updateProjectDefaultsMutation(this.projectId),
  );
  private readonly lastStatusOrdersByType = computed<Record<StatusType, string | null>>(() =>
    this.statusGroups().reduce(
      (orders, group) => {
        orders[group.type] = group.statuses[group.statuses.length - 1]?.order ?? null;
        return orders;
      },
      {
        [StatusType.Backlog]: null,
        [StatusType.InProgress]: null,
        [StatusType.Completed]: null,
        [StatusType.OnHold]: null,
        [StatusType.Cancelled]: null,
      } as Record<StatusType, string | null>,
    ),
  );

  openNewStatusDialog(type: StatusType) {
    this.dialog.open(StatusDialogForm, {
      data: {
        projectId: this.projectId,
        type,
        lastStatusOrder: this.lastStatusOrdersByType()[type],
      },
    });
  }

  openEditStatusDialog(status: Status) {
    this.dialog.open(StatusDialogForm, {
      data: {
        status,
        projectId: this.projectId,
      },
    });
  }

  openDeleteStatusDialog(id: number) {
    this.dialog.open(DeleteConfirmationDialog, {
      data: {
        kind: 'status',
        itemId: id,
        projectId: this.projectId,
      },
    });
  }

  updateDefaultStatus(defaultStatusId: number | null) {
    this.updateDefaultStatusMutation.mutate({
      defaultStatusId,
      defaultPriorityLevelId: this.defaultPriorityLevelId(),
    });
  }

  reorderStatuses(event: CdkDragDrop<Status[]>) {
    const { currentIndex, item, container, previousIndex } = event;
    if (previousIndex === currentIndex || !container.data) return;

    const reorderedStatuses = [...container.data];
    moveItemInArray(reorderedStatuses, previousIndex, currentIndex);

    const previousStatusOrder = reorderedStatuses[currentIndex - 1]?.order ?? null;
    const nextStatusOrder = reorderedStatuses[currentIndex + 1]?.order ?? null;
    const newOrder = generateLexicographicalOrder(previousStatusOrder, nextStatusOrder);
    const queryKey = this.statusQueries.keys.byProjectId(this.projectId);

    this.queryClient.setQueryData<Status[]>(queryKey, (current = []) =>
      [...current]
        .map((status) => (status.id === item.data.id ? { ...status, order: newOrder } : status))
        .sort((left, right) => left.order.localeCompare(right.order)),
    );

    const statusUpdateMutation = injectMutation(
      () => ({
        ...this.mutations.updateStatusMutation(item.data.id, this.projectId, {
          order: newOrder,
        }),
        onError: () =>
          this.queryClient.invalidateQueries({
            queryKey,
          }),
      }),
      { injector: this.injector },
    );

    statusUpdateMutation.mutate();
  }
}
