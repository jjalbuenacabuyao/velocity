import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatMenuModule } from '@angular/material/menu';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { PriorityLevel, UpdateIssueRequest } from '@core/types';
import { ActivatedRoute } from '@angular/router';
import { Mutations } from '../_data/mutations';

@Component({
  selector: 'vel-priority-level-selection',
  imports: [MatMenuModule, MatButtonModule, MatIconModule, MatTooltipModule],
  templateUrl: './priority-level-selection.html',
  styleUrl: './priority-level-selection.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PriorityLevelSelection {
  private readonly route = inject(ActivatedRoute);
  private readonly mutations = inject(Mutations);

  readonly issueId = input.required<number>();
  readonly priorityLevelId = input.required<number>();
  readonly priorityLevelOptions = input<PriorityLevel[]>([]);

  protected readonly priorityLevel = computed(() =>
    this.priorityLevelOptions().find(
      (priorityLevelOption) => priorityLevelOption.id === this.priorityLevelId(),
    ),
  );

  private readonly projectId = Number(this.route.snapshot.paramMap.get('projectId'));

  private readonly mutation = this.mutations.priorityLevelMutation(this.issueId);

  selectPriorityLevel(priorityLevelId: number) {
    if (!priorityLevelId) return;
    this.mutation.mutate({
      req: {
        projectId: this.projectId,
        priorityLevelId,
      } as UpdateIssueRequest,
    });
  }
}
