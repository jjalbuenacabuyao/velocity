import { Component, input } from '@angular/core';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import {
  IssueColumnConfig,
  IssueColumnId,
} from '../../team-issues-view-settings/issue-view-settings';

const FILL: Partial<Record<IssueColumnId, string>> = {
  key: 'w-12',
  title: 'w-4/5',
  status: 'w-20',
  priority: 'w-16',
  assignee: 'w-24',
  dueDate: 'w-16',
  startDate: 'w-16',
};

@Component({
  selector: 'vel-issue-table-row-skeleton',
  imports: [HlmSkeletonImports],
  templateUrl: './issue-table-row-skeleton.html',
  host: { class: 'flex h-11 items-center border-b', 'aria-hidden': 'true' },
})
export class IssueTableRowSkeleton {
  readonly columns = input.required<IssueColumnConfig[]>();

  protected fill(id: IssueColumnId) {
    return FILL[id] ?? 'w-3/4';
  }
}
