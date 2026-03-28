import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatMenuModule } from '@angular/material/menu';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Status, UpdateIssueRequest } from '@core/types';
import { ActivatedRoute } from '@angular/router';
import { Mutations } from '../_data/mutations';

@Component({
  selector: 'vel-status-selection',
  imports: [MatMenuModule, MatButtonModule, MatIconModule, MatTooltipModule],
  templateUrl: './status-selection.html',
  styleUrl: './status-selection.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusSelection {
  private readonly route = inject(ActivatedRoute);
  private readonly mutations = inject(Mutations);

  readonly issueId = input.required<number>();
  readonly statusId = input.required<number>();
  readonly statusOptions = input<Status[]>([]);

  protected readonly status = computed(() =>
    this.statusOptions().find((statusOption) => statusOption.id === this.statusId()),
  );

  private readonly projectId = Number(this.route.snapshot.paramMap.get('projectId'));

  private readonly mutation = this.mutations.statusMutation(this.issueId);

  selectStatus(statusId: number) {
    if (!statusId) return;
    this.mutation.mutate({
      req: {
        projectId: this.projectId,
        statusId,
      } as UpdateIssueRequest,
    });
  }
}
