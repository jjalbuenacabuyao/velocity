import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import { IssueRepo } from '@core/services';
import { Tag, UpdateIssueRequest } from '@core/types';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { QueryKeys } from '../_store/query-keys';

@Component({
  selector: 'vel-label-selection',
  imports: [
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatTooltipModule,
  ],
  templateUrl: './label-selection.html',
  styleUrl: './label-selection.css',
})
export class LabelSelection {
  private readonly issueRepo = inject(IssueRepo);
  private readonly route = inject(ActivatedRoute);
  private readonly queryKeys = inject(QueryKeys);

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
  private readonly queryKey = this.queryKeys.issuesQueryKey();
  private readonly mutation = injectMutation(() => ({
    mutationFn: ({ req }: { req: UpdateIssueRequest }) => this.issueRepo.updateIssue(this.issueId(), req),
    onMutate: ({ req }) => {
      const previousTagIds = this.currentTagIds();

      this.currentTagIds.set([...(req.tagIds ?? [])]);

      return previousTagIds;
    },
    onError: (_error, _variables, previousTagIds) => {
      if (!previousTagIds) return;

      this.currentTagIds.set(previousTagIds);
    },
    onSettled: (_data, _error, _variables, _onMutateResult, context) => {
      context.client.invalidateQueries({ queryKey: this.queryKey });
    },
  }));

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
