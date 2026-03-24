import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Sprint } from '@core/types';
import { UpcomingSprintCard } from '../upcoming-sprint-card/upcoming-sprint-card';

@Component({
  selector: 'vel-upcoming-sprints',
  imports: [UpcomingSprintCard],
  templateUrl: './upcoming-sprints.html',
  styleUrl: './upcoming-sprints.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UpcomingSprints {
  readonly upcomingSprints = input.required<Sprint[]>();
}
