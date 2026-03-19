import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleChange, MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { map } from 'rxjs';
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
  private readonly breakpointObserver = inject(BreakpointObserver);

  protected readonly calendar = viewChild(ScrumsheetCalendar);
  protected readonly isHandset = toSignal(
    this.breakpointObserver.observe(Breakpoints.Handset).pipe(map((result) => result.matches)),
    { initialValue: false },
  );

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
