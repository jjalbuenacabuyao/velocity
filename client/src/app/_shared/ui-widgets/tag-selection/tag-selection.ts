import {
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  model,
  output,
} from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideTag } from '@ng-icons/lucide';
import { FormValueControl } from '@angular/forms/signals';
import { params } from '@signality/core';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { TagQuery } from '@core/queries';
import { Tag } from '@_shared/types';
import { colorChipMapping, colorMapping } from '@_shared/utils';
import { TagPicker } from './tag-picker/tag-picker';

export type TagSelectionVariant = 'summary' | 'icon' | 'chips';

@Component({
  selector: 'vel-tag-selection',
  imports: [TagPicker, NgIcon],
  templateUrl: './tag-selection.html',
  styleUrl: './tag-selection.css',
})
export class TagSelection implements FormValueControl<string[]> {
  readonly variant = input<TagSelectionVariant>('summary');
  readonly maxChips = input<number | null>(null);
  readonly wrap = input(true);
  readonly tagIds = input<string[]>([]);
  readonly tooltipMessage = input('Tags');
  readonly align = input<'start' | 'end'>('end');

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

    return selected.map((t) => t.name).join(', ');
  });
  readonly tagsTooltip = computed(() =>
    this.selectedTags().length > 0 ? this.selectedTagNames() : 'Set tags',
  );

  readonly chipTags = computed(() => {
    const tags = this.selectedTags();
    const max = this.maxChips();
    return max == null ? tags : tags.slice(0, max);
  });
  readonly overflowCount = computed(() => {
    const max = this.maxChips();
    const length = this.selectedTags().length;
    return max != null && length > max ? length - max : 0;
  });

  // On one line, chips share the width: a short name keeps its size and the
  // long ones are cut short.
  readonly chipHostClass = computed(() =>
    this.wrap() ? 'min-w-0 max-w-full' : 'min-w-6 max-w-max grow basis-0',
  );

  readonly value = model<string[]>([]);
  readonly tagIdsChanged = output<string[]>();

  // Changes are emitted per toggle rather than batched until the popover
  // closes. In the `chips` variant each applied tag renders its own picker, so
  // deselecting a tag removes its chip and destroys the very picker the user is
  // holding open — its `closed` event never fires, and a close-based commit
  // would silently drop the deselection. Repeated updates are de-duplicated by
  // the per-field abort in issue-mutation, so emitting eagerly is cheap.
  selectTags(tags: Tag[] | null | undefined) {
    const selected = tags ?? [];
    const selectedIds = selected.map((tag) => tag.id);
    const currentIds = this.tagIds() ?? this.value();

    this.selectedTags.set(selected);
    this.value.set(selectedIds);

    if (this.arrayEquals(selectedIds, currentIds)) return;

    this.tagIdsChanged.emit(selectedIds);
  }

  protected chipTriggerClass(tag: Tag) {
    return `h-auto max-w-full gap-1 rounded-full border px-1.5 py-0.5 text-xs font-normal ${
      this.chipClass[tag.color] ?? this.chipClass['gray']
    }`;
  }

  protected iconTriggerClass() {
    return this.selectedTags().length === 0 ? 'size-6' : 'h-6 gap-1';
  }

  private arrayEquals(a: string[], b: string[]) {
    return (
      a.length === b.length && a.every((value, index) => value === b[index])
    );
  }
}
