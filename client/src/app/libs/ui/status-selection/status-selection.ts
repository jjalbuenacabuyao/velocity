import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmComboboxImports } from '@spartan-ng/helm/combobox';
import { HlmLabel } from '@spartan-ng/helm/label';
import { WorkspaceQuery } from '../../queries';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { Status } from '../../types';
import { NgIcon } from '@ng-icons/core';
import { lucideCircleDashed } from '@ng-icons/lucide';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'vel-status-selection',
  imports: [HlmComboboxImports, HlmButtonImports, HlmFieldImports, HlmLabel, NgIcon],
  templateUrl: './status-selection.html',
  styleUrl: './status-selection.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusSelection {
  private workspaceQuery = inject(WorkspaceQuery);
  private activatedRoute = inject(ActivatedRoute);

  readonly workspaceId = this.activatedRoute.snapshot.paramMap.get('workspaceId');

  readonly statusQuery = injectQuery(() => ({
    ...this.workspaceQuery.getWorkspaceStatuses(this.workspaceId!),
  }));

  readonly statuses = this.statusQuery.data;

  protected readonly statusIcon = lucideCircleDashed;
  readonly selectedStatus = signal<Status | null>(null);

  private setFirstStatusAsDefaultValue = effect(() => {
    const statuses = this.statuses();
    if (statuses && statuses.length) {
      this.selectedStatus.set(statuses[0]);
    }
  });
}
