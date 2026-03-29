import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  Injector,
} from '@angular/core';
import { SectionHeader } from '../section-header/section-header';
import { Queries } from '../_data/queries';
import { ActivatedRoute } from '@angular/router';
import { injectMutation, injectQuery } from '@tanstack/angular-query-experimental';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog } from '@angular/material/dialog';
import { MatListModule } from '@angular/material/list';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatSelect, MatOption } from '@angular/material/select';
import {
  CdkDrag,
  CdkDragDrop,
  CdkDragHandle,
  CdkDragPlaceholder,
  CdkDropList,
  moveItemInArray,
} from '@angular/cdk/drag-drop';
import { Mutations } from '../_data/mutations';
import { PriorityLevel } from '@core/types';
import { WorkspaceStore } from '@core/store';
import { generateLexicographicalOrder } from '@_shared/lexicographical-order-generator';
import { QueryKeys } from '../_store/query-keys';
import { PriorityLevelDialogForm } from '../priority-level-dialog-form/priority-level-dialog-form';
import { DeleteConfirmationDialog } from '../delete-confirmation-dialog/delete-confirmation-dialog';

@Component({
  selector: 'vel-priority-level-settings',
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
  templateUrl: './priority-level-settings.html',
  styleUrl: './priority-level-settings.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PriorityLevelSettings {
  private readonly route = inject(ActivatedRoute);
  private readonly queries = inject(Queries);
  private readonly mutations = inject(Mutations);
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);
  private readonly queryKeys = inject(QueryKeys);
  private readonly workspaceStore = inject(WorkspaceStore);

  private readonly projectId = Number(this.route.snapshot.paramMap.get('projectId'));

  private readonly syncPlKey = effect(() => {
    this.queryKeys.setPlQueryKey(['priority-levels', this.projectId]);
  });

  private readonly plQuery = injectQuery(() => this.queries.priorityLevelsQuery(this.projectId));
  readonly priorityLevels = computed(() => {
    const data = this.plQuery.data();
    return data ?? [];
  });
  readonly defaultPriorityLevelId = computed(
    () =>
      this.workspaceStore.getWorkspaceProjectById(this.projectId)?.defaultPriorityLevelId ?? null,
  );
  readonly defaultStatusId = computed(
    () => this.workspaceStore.getWorkspaceProjectById(this.projectId)?.defaultStatusId ?? null,
  );
  readonly updateDefaultPriorityLevelMutation = injectMutation(() =>
    this.mutations.updateProjectDefaultsMutation(this.projectId),
  );
  private readonly lastPlOrder = computed(() => {
    const pls = this.priorityLevels();
    if (pls.length === 0) return null;
    return pls[pls.length - 1].order;
  });

  openNewPriorityLevelDialog() {
    const _dialogRef = this.dialog.open(PriorityLevelDialogForm, {
      data: {
        projectId: this.projectId,
        lastPlOrder: this.lastPlOrder(),
      },
    });
  }

  openDeletePriorityLevelDialog(id: number) {
    const _dialogRef = this.dialog.open(DeleteConfirmationDialog, {
      data: {
        kind: 'priority-level',
        itemId: id,
        projectId: this.projectId,
      },
    });
  }

  openEditPriorityLevelDialog(priorityLevel: PriorityLevel) {
    const _dialogRef = this.dialog.open(PriorityLevelDialogForm, {
      data: {
        priorityLevel,
        projectId: this.projectId,
      },
    });
  }

  updateDefaultPriorityLevel(defaultPriorityLevelId: number | null) {
    this.updateDefaultPriorityLevelMutation.mutate({
      defaultStatusId: this.defaultStatusId(),
      defaultPriorityLevelId,
    });
  }

  reorderPriorityLevels(event: CdkDragDrop<PriorityLevel[]>) {
    const { currentIndex, item, container, previousIndex } = event;
    if (previousIndex === currentIndex || !container.data) return;

    if (previousIndex !== currentIndex) {
      moveItemInArray(container.data, previousIndex, currentIndex);
    }

    const prevPl = container.data[currentIndex - 1]?.order ?? null;
    const nextPl = container.data[currentIndex + 1]?.order ?? null;

    const newOrder = generateLexicographicalOrder(prevPl, nextPl);

    const plUpdateMutation = injectMutation(
      () => ({
        ...this.mutations.updatePriorityLevelMutation(item.data.id, this.projectId, {
          order: newOrder,
        }),
        onError: () => moveItemInArray(container.data!, currentIndex, previousIndex),
      }),
      { injector: this.injector },
    );
    plUpdateMutation.mutate();
  }
}
