import { lucideCircleDashed, lucideMinus } from '@ng-icons/lucide';
import { User } from '@_shared/types';
import { IssueGroupingOptionValue } from '../../teams/team-issues/team-issues-view-settings/issue-view-settings';
import { colorTextMapping } from './color-mapping';
import { IssueGroupingRefs } from './issue-grouping';
import { priorityLevelIconMapping } from './priority-level-icon-mapping';
import { statusIconMapping } from './status-icon-mapping';

export type GroupDecoration =
  | {
      kind: 'icon';
      icon: string;
      colorClass: string;
    }
  | {
      kind: 'assignee';
      user: User;
    }
  | null;

export function groupDecoration(
  grouping: IssueGroupingOptionValue,
  groupId: string,
  refs: Pick<IssueGroupingRefs, 'statuses' | 'priorityLevels' | 'members'>,
): GroupDecoration {
  if (grouping === 'status') {
    const status = refs.statuses.find((candidate) => candidate.id === groupId);
    if (!status) return null;

    return {
      kind: 'icon',
      icon: statusIconMapping[status.statusType] ?? lucideCircleDashed,
      colorClass:
        colorTextMapping[status.color.toLowerCase()] ??
        colorTextMapping['gray'],
    };
  }

  if (grouping === 'priority') {
    const priorityLevel = refs.priorityLevels.find(
      (candidate) => candidate.id === groupId,
    );

    return {
      kind: 'icon',
      icon: priorityLevel
        ? (priorityLevelIconMapping[priorityLevel.icon] ?? lucideMinus)
        : lucideMinus,
      colorClass: priorityLevel
        ? (colorTextMapping[priorityLevel.color.toLowerCase()] ??
          colorTextMapping['gray'])
        : colorTextMapping['gray'],
    };
  }

  if (grouping === 'assignee') {
    const user = refs.members.find((candidate) => candidate.id === groupId);
    return user ? { kind: 'assignee', user } : null;
  }

  return null;
}
