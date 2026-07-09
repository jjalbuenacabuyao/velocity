import {
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  model,
  output,
} from '@angular/core';
import { HlmComboboxImports } from '@spartan-ng/helm/combobox';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { TagQuery } from '../../queries';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { Tag } from '../../types';
import { NgIcon } from '@ng-icons/core';
import { lucideTag } from '@ng-icons/lucide';
import { FormValueControl } from '@angular/forms/signals';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { params } from '@signality/core';
import { colorChipMapping, colorMapping } from '../../utils';

@Component({
  selector: 'vel-tag-selection',
  imports: [HlmComboboxImports, HlmFieldImports, NgIcon, HlmTooltipImports],
  templateUrl: './tag-selection.html',
  styleUrl: './tag-selection.css',
})
export class TagSelection implements FormValueControl<string[]> {
  readonly iconOnly = input(false);
  readonly plain = input(false);
  readonly chips = input(false);
  readonly block = input(false);
  readonly tagIds = input<string[]>([]);
  readonly tooltipMessage = input('Tags');

  private tagQueryService = inject(TagQuery);

  private routeParams = params<{ workspaceId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);
  protected readonly tagIcon = lucideTag;
  protected readonly colorClass = colorMapping;
  protected readonly chipClass = colorChipMapping;

  readonly tagQuery = injectQuery(() => ({
    ...this.tagQueryService.getWorkspaceTags(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined,
  }));
  readonly tags = this.tagQuery.data;

  readonly selectedTags = linkedSignal(() => {
    const selectedTagIds = this.tagIds() ?? [];
    if (selectedTagIds.length == 0) return [];

    const tags = this.tags();
    if (!tags) return [];

    return selectedTagIds
      .map((id) => tags.find((tag) => tag.id === id))
      .filter((tag): tag is Tag => tag !== undefined);
  });
  readonly selectedTagNames = computed(() => {
    const selected = this.selectedTags();
    if (selected.length === 0) return '';

    const names = selected.map((t) => t.name).join(', ');
    return names;
  });
  readonly value = model<string[]>([]); // for signal form
  readonly tagIdsChanged = output<string[]>();

  selectTags(tags: Tag[] | null | undefined) {
    const selectedTags = tags ?? [];
    const selectedIds = selectedTags.map((tag) => tag.id);

    this.selectedTags.set(selectedTags);
    this.value.set(selectedIds);
  }

  commitTagIds() {
    if (!this.tags()) return;

    const selectedIds = this.selectedTags().map((tag) => tag.id);
    const currentIds = this.tagIds() ?? this.value();

    if (this.arrayEquals(selectedIds, currentIds)) return;

    this.value.set(selectedIds);
    this.tagIdsChanged.emit(selectedIds);
  }

  protected visibleChipTags(tags: Tag[]) {
    return tags.length > 1 ? tags.slice(0, 1) : tags;
  }

  protected overflowChipCount(tags: Tag[]) {
    return tags.length > 1 ? tags.length - 1 : 0;
  }

  private arrayEquals(a: string[], b: string[]) {
    return (
      a.length === b.length && a.every((value, index) => value === b[index])
    );
  }
}
