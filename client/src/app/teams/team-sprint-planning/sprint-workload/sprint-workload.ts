import { Component, computed, input } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideCircleUser } from '@ng-icons/lucide';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { IssueGroupCount, NO_VALUE_FILTER_ID, User } from '@_shared/types';
import { UserAvatar } from '@_shared/ui-widgets/user-avatar/user-avatar';
import { amount } from '../amount';

@Component({
  selector: 'vel-sprint-workload',
  imports: [HlmTooltipImports, NgIcon, UserAvatar],
  templateUrl: './sprint-workload.html',
  viewProviders: [provideIcons({ lucideCircleUser })],
  host: { class: 'block shrink-0' },
})
export class SprintWorkload {
  /** The sprint's issues, counted by assignee. */
  readonly groups = input.required<IssueGroupCount[]>();
  readonly members = input.required<User[]>();
  readonly unestimated = input(0);

  // The person with the most points first, and what nobody has taken last.
  protected readonly loads = computed(() => {
    const members = new Map(this.members().map((user) => [user.id, user]));

    return this.groups()
      .filter((group) => group.count > 0)
      .map((group) => {
        const user = members.get(group.groupKey) ?? null;
        const unassigned = group.groupKey === NO_VALUE_FILTER_ID;
        const name = user
          ? `${user.firstName} ${user.lastName}`.trim() || user.email
          : unassigned
            ? 'Unassigned'
            : 'Former member';
        const unestimated =
          group.unestimated > 0 ? `, ${group.unestimated} not estimated` : '';

        return {
          id: group.groupKey,
          user,
          unassigned,
          points: group.storyPointsSum,
          issues: group.count,
          // Without points, the number of issues says more than a zero.
          label:
            group.storyPointsSum > 0
              ? `${group.storyPointsSum} pts`
              : amount(group.count, 'issue'),
          details: `${name}: ${amount(group.storyPointsSum, 'point')} in ${amount(group.count, 'issue')}${unestimated}`,
        };
      })
      .sort(
        (a, b) =>
          Number(a.unassigned) - Number(b.unassigned) ||
          b.points - a.points ||
          b.issues - a.issues,
      );
  });
}
