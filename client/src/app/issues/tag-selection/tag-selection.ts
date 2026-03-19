import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Tag } from '@core/types';
import { Mutations } from '../_data/mutations';

@Component({
  selector: 'vel-tag-selection',
  imports: [MatButtonModule, MatIconModule, MatMenuModule, MatTooltipModule],
  templateUrl: './tag-selection.html',
  styleUrl: './tag-selection.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TagSelection {
  private readonly route = inject(ActivatedRoute);
  private readonly mutations = inject(Mutations);

  readonly issueId = input.required<number>();
  readonly availableTags = input<Tag[]>([]);
  readonly selectedTagIds = input<number[]>([]);

  protected readonly currentTagIds = signal<number[]>([]);
  protected readonly selectedTags = computed(() =>
    this.availableTags().filter((tag) => this.currentTagIds().includes(tag.id)),
  );
  protected readonly tooltip = computed(() => {
    const selectedTags = this.selectedTags();
    if (!selectedTags.length) return 'Tags';

    return `Tags: ${selectedTags.map((tag) => tag.title).join(', ')}`;
  });

  private readonly projectId = Number(this.route.snapshot.paramMap.get('projectId'));
  private readonly mutation = this.mutations.tagMutation(this.issueId, this.currentTagIds);

  private readonly syncCurrentSelection = effect(() => {
    this.currentTagIds.set([...this.selectedTagIds()]);
  });

  protected isSelected(tagId: number) {
    return this.currentTagIds().includes(tagId);
  }

  protected toggleTag(tagId: number) {
    const nextTagIds = this.currentTagIds().includes(tagId)
      ? this.currentTagIds().filter((selectedTagId) => selectedTagId !== tagId)
      : [...this.currentTagIds(), tagId];

    this.mutation.mutate({
      req: {
        projectId: this.projectId,
        tagIds: nextTagIds,
      },
    });
  }
}
