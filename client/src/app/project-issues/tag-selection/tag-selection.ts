import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import { IssueMutations } from '@core/mutations';
import { IssueQueries } from '@core/queries';
import { TagRepo } from '@core/services';
import { MinimalIssue, Tag } from '@core/types';
import { injectMutation, injectQuery } from '@tanstack/angular-query-experimental';

@Component({
  selector: 'vel-tag-selection',
  imports: [MatButtonModule, MatIconModule, MatMenuModule, MatTooltipModule],
  templateUrl: './tag-selection.html',
  styleUrl: './tag-selection.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TagSelection {
  private readonly route = inject(ActivatedRoute);
  private readonly issueMutations = inject(IssueMutations);
  private readonly issueQueries = inject(IssueQueries);
  private readonly tagRepo = inject(TagRepo);

  readonly issueId = input.required<number>();
  readonly selectedTagIds = input<number[]>([]);

  private readonly projectId = Number(this.route.snapshot.paramMap.get('projectId'));
  private readonly issuesQueryKey = this.issueQueries.keys.byProjectId(this.projectId);
  private readonly staleTime = 5 * 60 * 1000;
  private readonly tagsQuery = injectQuery(() => ({
    queryKey: ['tags', this.projectId],
    queryFn: () => this.tagRepo.getTagsByProjectId(this.projectId),
    staleTime: this.staleTime,
  }));
  protected readonly availableTags = computed(() => this.tagsQuery.data() ?? []);
  protected readonly currentTagIds = signal<number[]>([]);
  protected readonly selectedTags = computed(() =>
    this.availableTags().filter((tag) => this.currentTagIds().includes(tag.id)),
  );
  protected readonly tooltip = computed(() => {
    const selectedTags = this.selectedTags();
    if (!selectedTags.length) return 'Tags';

    return `Tags: ${selectedTags.map((tag) => tag.title).join(', ')}`;
  });

  private readonly mutation = injectMutation(() => ({
    ...this.issueMutations.update(this.projectId),
    onMutate: ({ id, req }, context) => {
      const previousTagIds = this.currentTagIds();
      const previousIssues = context.client.getQueryData<MinimalIssue[]>(this.issuesQueryKey);

      context.client.setQueryData<MinimalIssue[]>(this.issuesQueryKey, (currentIssues = []) =>
        currentIssues.map((issue) =>
          issue.id === id
            ? {
                ...issue,
                tagIds: req.tagIds === undefined ? issue.tagIds : [...req.tagIds],
              }
            : issue,
        ),
      );
      this.currentTagIds.set([...(req.tagIds ?? [])]);

      return {
        previousIssues,
        previousTagIds,
      };
    },
    onError: (_error, _variables, rollbackState, context) => {
      if (!rollbackState) return;

      this.currentTagIds.set(rollbackState.previousTagIds);
      context.client.setQueryData(this.issuesQueryKey, rollbackState.previousIssues);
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
      id: this.issueId(),
      req: {
        projectId: this.projectId,
        tagIds: nextTagIds,
      },
    });
  }
}
