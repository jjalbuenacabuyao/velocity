import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  Injector,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { injectMutation, injectQuery } from '@tanstack/angular-query-experimental';
import { SectionHeader } from '../section-header/section-header';
import { Queries } from '../_data/queries';
import { Mutations } from '../_data/mutations';
import { MatDialog } from '@angular/material/dialog';
import { QueryKeys } from '../_store/query-keys';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatOption, MatSelect } from '@angular/material/select';
import {
  CdkDrag,
  CdkDragDrop,
  CdkDragHandle,
  CdkDragPlaceholder,
  CdkDropList,
  moveItemInArray,
} from '@angular/cdk/drag-drop';
import { Status } from '@core/types';
import { WorkspaceStore } from '@core/store';
import { generateLexicographicalOrder } from '@_shared/lexicographical-order-generator';
import { StatusDialogForm } from '../status-dialog-form/status-dialog-form';
import { DeleteConfirmationDialog } from '../delete-confirmation-dialog/delete-confirmation-dialog';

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
  private readonly route = inject(ActivatedRoute);
  private readonly queries = inject(Queries);
  private readonly mutations = inject(Mutations);
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);
  private readonly queryKeys = inject(QueryKeys);
  private readonly workspaceStore = inject(WorkspaceStore);

  private readonly projectId = Number(this.route.snapshot.paramMap.get('projectId'));

  private readonly syncStatusKey = effect(() => {
    this.queryKeys.setStatusQueryKey(['statuses', this.projectId]);
  });

  private readonly statusQuery = injectQuery(() => this.queries.statusesQuery(this.projectId));
  readonly statuses = computed(() => {
    const data = this.statusQuery.data();
    return data ?? [];
  });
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
  private readonly lastStatusOrder = computed(() => {
    const statuses = this.statuses();
    if (statuses.length === 0) return null;
    return statuses[statuses.length - 1].order;
  });

  openNewStatusDialog() {
    this.dialog.open(StatusDialogForm, {
      data: {
        projectId: this.projectId,
        lastStatusOrder: this.lastStatusOrder(),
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

    if (previousIndex !== currentIndex) {
      moveItemInArray(container.data, previousIndex, currentIndex);
    }

    const previousStatusOrder = container.data[currentIndex - 1]?.order ?? null;
    const nextStatusOrder = container.data[currentIndex + 1]?.order ?? null;
    const newOrder = generateLexicographicalOrder(previousStatusOrder, nextStatusOrder);

    const statusUpdateMutation = injectMutation(
      () => ({
        ...this.mutations.updateStatusMutation(item.data.id, this.projectId, {
          order: newOrder,
        }),
        onError: () => moveItemInArray(container.data!, currentIndex, previousIndex),
      }),
      { injector: this.injector },
    );

    statusUpdateMutation.mutate();
  }
}
