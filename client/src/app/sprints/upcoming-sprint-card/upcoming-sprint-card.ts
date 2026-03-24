import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatIconModule } from '@angular/material/icon';
import { Sprint } from '@core/types';

@Component({
  selector: 'vel-upcoming-sprint-card',
  imports: [MatCardModule, MatIconModule, MatButtonModule, MatChipsModule],
  templateUrl: './upcoming-sprint-card.html',
  styleUrl: './upcoming-sprint-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UpcomingSprintCard {
  readonly sprint = input.required<Sprint>()
}
