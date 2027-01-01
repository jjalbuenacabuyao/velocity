import { Component, computed, inject, input } from '@angular/core';
import { injectMutation, injectQuery } from '@tanstack/angular-query';
import { NgIcon } from '@ng-icons/core';
import {
  lucideBox,
  lucideCircleDot,
  lucideFileText,
  lucideOrbit,
  lucideTrash2,
  lucideUndo2,
} from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { DateTime } from 'luxon';
import { TrashMutation } from '@core/mutations';
import { injectPageTitle } from '@core/navigation/page-title';
import { TrashQuery } from '@core/queries';
import { ShortDatePipe } from '@_shared/pipes';
import { TrashListItem } from '@_shared/types';
import { ConfirmDelete } from '@_shared/ui-widgets/confirm-delete/confirm-delete';
import { EmptyState } from '@_shared/ui-widgets/empty-state/empty-state';
import { LoadError } from '@_shared/ui-widgets/load-error/load-error';

@Component({
  selector: 'vel-trash',
  imports: [
    HlmButtonImports,
    HlmSkeletonImports,
    HlmTableImports,
    NgIcon,
    ConfirmDelete,
    EmptyState,
    LoadError,
    ShortDatePipe,
  ],
  templateUrl: './trash.html',
})
export class Trash {
  readonly workspaceId = input.required<string>();

  private readonly trashQuery = inject(TrashQuery);
  private readonly trashMutation = inject(TrashMutation);

  protected readonly trashIcon = lucideTrash2;
  protected readonly restoreIcon = lucideUndo2;
  protected readonly skeletonRows = [0, 1, 2];
  protected readonly kinds = {
    issue: { label: 'Issue', icon: lucideCircleDot },
    project: { label: 'Project', icon: lucideBox },
    sprint: { label: 'Sprint', icon: lucideOrbit },
    page: { label: 'Page', icon: lucideFileText },
  };

  protected readonly query = injectQuery(() => ({
    ...this.trashQuery.getTrash(this.workspaceId()),
  }));
  protected readonly items = computed(() => this.query.data() ?? []);

  protected readonly restoreMutation = injectMutation(() => ({
    ...this.trashMutation.restore(this.workspaceId()),
  }));
  protected readonly deleteMutation = injectMutation(() => ({
    ...this.trashMutation.deleteForever(this.workspaceId()),
  }));
  protected readonly isBusy = computed(
    () => this.restoreMutation.isPending() || this.deleteMutation.isPending(),
  );

  private readonly pageTitle = injectPageTitle(() => 'Trash');

  protected nameOf(item: TrashListItem) {
    return item.title || 'Untitled';
  }

  protected timeLeft(item: TrashListItem) {
    const days = Math.ceil(
      DateTime.fromISO(item.expiresAt).diffNow('days').days,
    );
    if (days <= 0) return 'Today';
    return days === 1 ? '1 day' : `${days} days`;
  }
}
