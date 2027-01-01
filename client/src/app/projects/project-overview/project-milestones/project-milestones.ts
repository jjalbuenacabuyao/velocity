import { Component, inject, input, output } from '@angular/core';
import { injectMutation, injectQuery } from '@tanstack/angular-query';
import { NgIcon } from '@ng-icons/core';
import { lucideMilestone } from '@ng-icons/lucide';
import { HlmProgressImports } from '@spartan-ng/helm/progress';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { DateTime } from 'luxon';
import { MilestoneQuery } from '@core/queries';
import { MilestoneMutation } from '@core/mutations';
import { MilestoneProgress } from '@_shared/types';
import { ShortDatePipe } from '@_shared/pipes';
import { ConfirmDelete } from '@_shared/ui-widgets/confirm-delete/confirm-delete';
import { EmptyState } from '@_shared/ui-widgets/empty-state/empty-state';
import { MilestonePopover } from '../milestone-popover/milestone-popover';

@Component({
  selector: 'vel-project-milestones',
  imports: [
    ConfirmDelete,
    EmptyState,
    HlmProgressImports,
    HlmSkeletonImports,
    MilestonePopover,
    NgIcon,
    ShortDatePipe,
  ],
  templateUrl: './project-milestones.html',
})
export class ProjectMilestones {
  readonly workspaceId = input.required<string>();
  readonly projectId = input.required<string>();
  readonly canEdit = input(false);
  /** Off for someone who can't see the project's issues. */
  readonly showsProgress = input(true);

  /** The ID of the milestone whose issues to show. */
  readonly opened = output<string>();

  private readonly milestoneQuery = inject(MilestoneQuery);
  private readonly milestoneMutation = inject(MilestoneMutation);

  protected readonly icon = lucideMilestone;

  protected readonly milestonesQuery = injectQuery(() =>
    this.milestoneQuery.getProjectMilestones(
      this.workspaceId(),
      this.projectId(),
    ),
  );

  protected readonly deleteMutation = injectMutation(() =>
    this.milestoneMutation.delete(this.workspaceId(), this.projectId()),
  );

  protected isLate({ dueDate, issueCount, doneIssueCount }: MilestoneProgress) {
    if (!this.showsProgress() || !dueDate) return false;
    if (issueCount > 0 && doneIssueCount === issueCount) return false;

    return dueDate < DateTime.now().toISODate();
  }
}
