import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleChange, MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { NavigationToggle } from '@_shared/navigation/navigation-toggle';
import { ProfileMenu } from '@_shared/profile-menu/profile-menu';
import { ScrumsheetCalendar } from './scrumsheet-calendar/scrumsheet-calendar';

@Component({
  selector: 'vel-scrumsheet',
  imports: [
    DatePipe,
    MatButtonModule,
    MatButtonToggleModule,
    MatIconModule,
    MatSlideToggleModule,
    MatToolbarModule,
    MatTooltipModule,
    ScrumsheetCalendar,
    NavigationToggle,
    ProfileMenu,
  ],
  templateUrl: './scrumsheet.html',
  styleUrl: './scrumsheet.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'grow min-h-0',
  },
})
export class Scrumsheet {
  protected readonly calendar = viewChild(ScrumsheetCalendar);

  protected readonly calendarDate = computed(() => this.calendar()?.calendarDate() ?? new Date());
  protected readonly preferredView = computed(() => this.calendar()?.preferredView() ?? 'week');
  protected readonly showWeekends = computed(() => this.calendar()?.showWeekends() ?? false);

  protected goToToday() {
    this.calendar()?.goToToday();
  }

  protected goToPreviousRange() {
    this.calendar()?.goToPreviousRange();
  }

  protected goToNextRange() {
    this.calendar()?.goToNextRange();
  }

  protected toggleShowWeekends(showWeekends: boolean) {
    this.calendar()?.setShowWeekends(showWeekends);
  }

  protected onSelectedViewChange(event: MatButtonToggleChange) {
    if (event.value === 'day' || event.value === 'week') {
      this.calendar()?.setPreferredView(event.value);
    }
  }
}
