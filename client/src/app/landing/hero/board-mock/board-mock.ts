import { ChangeDetectionStrategy, Component } from '@angular/core';

// Deliberately local, hand-written shapes: this is a static picture of the
// board, not a live one. It must never reach for `libs/types` or a query.
type MockCard = {
  key: string;
  title: string;
  tag: string;
  initials: string;
  points: number;
};

type MockColumn = {
  name: string;
  dot: string;
  // 375px shows one column, 768px two, 1024px all three. A mock shouldn't
  // invite horizontal scrolling, so the extras are hidden rather than clipped.
  show: string;
  cards: MockCard[];
};

@Component({
  selector: 'vel-board-mock',
  templateUrl: './board-mock.html',
  styleUrl: './board-mock.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BoardMock {
  // Velocity's own backlog — honest by construction, no invented customer.
  protected readonly columns: readonly MockColumn[] = [
    {
      name: 'Todo',
      dot: 'bg-muted-foreground/40',
      show: 'flex',
      cards: [
        {
          key: 'VEL-142',
          title: 'Add sprint burndown to team overview',
          tag: 'sprints',
          initials: 'JC',
          points: 5,
        },
        {
          key: 'VEL-139',
          title: 'Saved views: rename from the tab bar',
          tag: 'views',
          initials: 'MR',
          points: 2,
        },
        {
          key: 'VEL-137',
          title: 'Bulk-edit priority from the list view',
          tag: 'issues',
          initials: 'AT',
          points: 3,
        },
      ],
    },
    {
      name: 'In Progress',
      dot: 'bg-muted-foreground',
      show: 'hidden sm:flex',
      cards: [
        {
          key: 'VEL-128',
          title: 'Realtime: reconnect WebSocket on resume',
          tag: 'realtime',
          initials: 'JC',
          points: 8,
        },
        {
          key: 'VEL-131',
          title: 'Comment mentions notify subscribers',
          tag: 'notifications',
          initials: 'MR',
          points: 3,
        },
      ],
    },
    {
      name: 'Done',
      dot: 'bg-foreground',
      show: 'hidden lg:flex',
      cards: [
        {
          key: 'VEL-119',
          title: 'Per-workspace custom statuses and colors',
          tag: 'settings',
          initials: 'AT',
          points: 5,
        },
        {
          key: 'VEL-116',
          title: 'Drag issues between board columns',
          tag: 'issues',
          initials: 'JC',
          points: 5,
        },
      ],
    },
  ];
}
