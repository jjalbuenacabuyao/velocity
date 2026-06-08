import { Component, effect, inject, model, output, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { HlmComboboxImports } from '@spartan-ng/helm/combobox';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { TagQuery } from '../../queries';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { Tag } from '../../types';
import { NgIcon } from '@ng-icons/core';
import { lucideTag } from '@ng-icons/lucide';
import { FormValueControl } from '@angular/forms/signals';

@Component({
  selector: 'vel-tag-selection',
  imports: [HlmComboboxImports, HlmFieldImports, NgIcon],
  templateUrl: './tag-selection.html',
  styleUrl: './tag-selection.css',
})
export class TagSelection implements FormValueControl<string[]> {
  private activatedRoute = inject(ActivatedRoute);
  private tagQueryService = inject(TagQuery);

  private readonly workspaceId = this.activatedRoute.snapshot.paramMap.get('workspaceId');
  protected readonly tagIcon = lucideTag;

  readonly tagQuery = injectQuery(() => ({
    ...this.tagQueryService.getWorkspaceTags(this.workspaceId!),
  }));
  readonly tags = this.tagQuery.data;

  readonly selectedTags = signal<Tag[]>([]);
  readonly value = model<string[]>([]); // for signal form
  readonly tagIdsChanged = output<string[]>();

  private emitTagIds = effect(() => {
    const selectedIds = this.selectedTags().map((t) => t.id);
    this.value.update(() => selectedIds);
    this.tagIdsChanged.emit(selectedIds);
  });
}
