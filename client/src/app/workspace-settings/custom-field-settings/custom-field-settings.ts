import {
  CdkDrag,
  CdkDragDrop,
  CdkDragHandle,
  CdkDropList,
  moveItemInArray,
} from '@angular/cdk/drag-drop';
import { Component, computed, inject, input } from '@angular/core';
import { injectMutation, injectQuery } from '@tanstack/angular-query';
import { NgIcon } from '@ng-icons/core';
import { lucideGripVertical, lucidePencil, lucidePlus } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { CustomFieldMutation } from '@core/mutations';
import { CustomFieldQuery } from '@core/queries';
import { CustomField } from '@_shared/types';
import {
  compareOrder,
  customFieldTypeMeta,
  generateLexicographicalOrder,
} from '@_shared/utils';
import { ConfirmDelete } from '@_shared/ui-widgets/confirm-delete/confirm-delete';
import { CustomFieldDialog } from '../custom-field-dialog/custom-field-dialog';

@Component({
  selector: 'vel-custom-field-settings',
  imports: [
    CdkDrag,
    CdkDragHandle,
    CdkDropList,
    ConfirmDelete,
    CustomFieldDialog,
    HlmButtonImports,
    HlmSkeletonImports,
    NgIcon,
  ],
  templateUrl: './custom-field-settings.html',
})
export class CustomFieldSettings {
  readonly workspaceId = input.required<string>();

  private readonly customFieldQuery = inject(CustomFieldQuery);
  private readonly customFieldMutation = inject(CustomFieldMutation);

  protected readonly typeMeta = customFieldTypeMeta;
  protected readonly addIcon = lucidePlus;
  protected readonly editIcon = lucidePencil;
  protected readonly gripIcon = lucideGripVertical;
  protected readonly skeletonRows = [0, 1];

  protected readonly fieldsQuery = injectQuery(() =>
    this.customFieldQuery.getCustomFields(this.workspaceId()),
  );
  protected readonly fields = computed(() =>
    [...(this.fieldsQuery.data() ?? [])].sort((a, b) =>
      compareOrder(a.order, b.order),
    ),
  );
  protected readonly lastOrder = computed(
    () => this.fields().at(-1)?.order ?? null,
  );

  private readonly reorderMutation = injectMutation(() =>
    this.customFieldMutation.reorder(this.workspaceId()),
  );
  protected readonly deleteMutation = injectMutation(() =>
    this.customFieldMutation.delete(this.workspaceId()),
  );

  protected reorder({
    previousIndex,
    currentIndex,
  }: CdkDragDrop<CustomField[]>) {
    if (previousIndex === currentIndex) return;

    const fields = [...this.fields()];
    moveItemInArray(fields, previousIndex, currentIndex);

    this.reorderMutation.mutate({
      id: fields[currentIndex].id,
      order: generateLexicographicalOrder(
        fields[currentIndex - 1]?.order ?? null,
        fields[currentIndex + 1]?.order ?? null,
      ),
    });
  }
}
