import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Sprint } from '@core/types';

@Component({
  selector: 'vel-active-sprint-card',
  imports: [
    MatCardModule,
    DatePipe,
    MatIconModule,
    MatProgressBarModule,
    MatButtonModule,
    MatChipsModule,
  ],
  templateUrl: './active-sprint-card.html',
  styleUrl: './active-sprint-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ActiveSprintCard {
  readonly activeSprint = input.required<Sprint>();
}
