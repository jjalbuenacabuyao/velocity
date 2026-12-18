import { Component, computed, inject, input } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { params } from '@signality/core';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { PriorityLevelQuery, StatusQuery, UserQuery } from '@core/queries';
import { groupDecoration } from '@_shared/utils/group-decoration';
import { IssueGroupingOptionValue } from '../../../teams/team-issues/team-issues-view-settings/issue-view-settings';
import { UserAvatar } from '../user-avatar/user-avatar';

@Component({
  selector: 'vel-group-glyph',
  imports: [NgIcon, UserAvatar],
  templateUrl: './group-glyph.html',
  host: { class: 'contents' },
})
export class GroupGlyph {
  readonly grouping = input.required<IssueGroupingOptionValue>();
  readonly groupId = input.required<string>();

  private readonly statusQueryService = inject(StatusQuery);
  private readonly priorityLevelQueryService = inject(PriorityLevelQuery);
  private readonly userQueryService = inject(UserQuery);

  private readonly routeParams = params<{ workspaceId: string }>();
  private readonly workspaceId = computed(() => this.routeParams().workspaceId);

  // Each lookup only runs for the grouping that needs it. The views already
  // load all three, so these read from the cache.
  private readonly statusQuery = injectQuery(() => ({
    ...this.statusQueryService.getWorkspaceStatuses(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined && this.grouping() === 'status',
  }));
  private readonly priorityLevelsQuery = injectQuery(() => ({
    ...this.priorityLevelQueryService.getWorkspacePriorityLevels(
      this.workspaceId() ?? '',
    ),
    enabled: this.workspaceId() !== undefined && this.grouping() === 'priority',
  }));
  private readonly membersQuery = injectQuery(() => ({
    ...this.userQueryService.getWorkspaceMembers(this.workspaceId() ?? ''),
    enabled: this.workspaceId() !== undefined && this.grouping() === 'assignee',
  }));

  protected readonly decoration = computed(() =>
    groupDecoration(this.grouping(), this.groupId(), {
      statuses: this.statusQuery.data() ?? [],
      priorityLevels: this.priorityLevelsQuery.data() ?? [],
      members: this.membersQuery.data() ?? [],
    }),
  );
}
