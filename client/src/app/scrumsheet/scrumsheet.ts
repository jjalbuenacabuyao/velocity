import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatSelectModule } from '@angular/material/select';
import { MatFormFieldModule } from '@angular/material/form-field';
import { map } from 'rxjs';
import { NavigationToggle } from '@_shared/navigation/navigation-toggle';
import { ProfileMenu } from '@_shared/profile-menu/profile-menu';
import { ScrumsheetCalendar } from './scrumsheet-calendar/scrumsheet-calendar';
import { ScrumsheetList } from './scrumsheet-list/scrumsheet-list';

const PREFERRED_VIEW_STORAGE_KEY = 'scrumsheet-preferred-view';
const SHOW_WEEKENDS_STORAGE_KEY = 'scrumsheet-show-weekends';
const VIEW_MODE_STORAGE_KEY = 'scrumsheet-view-mode';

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
    MatSelectModule,
    MatFormFieldModule,
    ScrumsheetCalendar,
    ScrumsheetList,
    NavigationToggle,
    ProfileMenu,
  ],
  templateUrl: './scrumsheet.html',
  styleUrl: './scrumsheet.css',
  providers: [DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'grow min-h-0',
  },
})
export class Scrumsheet {
  private readonly breakpointObserver = inject(BreakpointObserver);
  private readonly datePipe = inject(DatePipe);

  protected readonly calendar = viewChild(ScrumsheetCalendar);
  protected readonly isHandset = toSignal(
    this.breakpointObserver.observe(Breakpoints.Handset).pipe(map((result) => result.matches)),
    { initialValue: false },
  );

  readonly calendarDate = signal(new Date());
  readonly preferredView = signal<'day' | 'week'>(this.getStoredPreferredView());
  readonly showWeekends = signal(this.getStoredShowWeekends());
  readonly viewMode = signal<'calendar' | 'list'>(this.getStoredViewMode());

  readonly formattedDateRange = computed(() => {
    const date = this.calendarDate();
    const view = this.preferredView();
    const isHandset = this.isHandset();

    if (view === 'day') {
      return this.datePipe.transform(date, isHandset ? 'MMM d, y' : 'MMMM d, y');
    } else {
      const start = new Date(date);
      start.setDate(date.getDate() - date.getDay());
      const end = new Date(start);
      end.setDate(start.getDate() + 6);

      const startFormat = start.getMonth() === end.getMonth() ? 'MMMM d' : 'MMMM d';
      const endFormat = 'd, y';

      if (start.getMonth() === end.getMonth()) {
        return `${this.datePipe.transform(start, 'MMMM d')} - ${this.datePipe.transform(
          end,
          'd, y',
        )}`;
      } else if (start.getFullYear() === end.getFullYear()) {
        return `${this.datePipe.transform(start, 'MMMM d')} - ${this.datePipe.transform(
          end,
          'MMMM d, y',
        )}`;
      } else {
        return `${this.datePipe.transform(start, 'MMMM d, y')} - ${this.datePipe.transform(
          end,
          'MMMM d, y',
        )}`;
      }
    }
  });

  constructor() {
    this.persistPreferences();
  }

  private persistPreferences() {
    this.setStoredPreferredView(this.preferredView());
    this.setStoredShowWeekends(this.showWeekends());
    this.setStoredViewMode(this.viewMode());
  }

  protected goToToday() {
    this.calendarDate.set(new Date());
  }

  protected goToPreviousRange() {
    this.navigate(-1);
  }

  protected goToNextRange() {
    this.navigate(1);
  }

  private navigate(direction: number) {
    const current = this.calendarDate();
    const next = new Date(current);
    if (this.preferredView() === 'week') {
      next.setDate(current.getDate() + direction * 7);
    } else {
      next.setDate(current.getDate() + direction);
    }
    this.calendarDate.set(next);
  }

  protected toggleShowWeekends(showWeekends: boolean) {
    this.showWeekends.set(showWeekends);
    this.setStoredShowWeekends(showWeekends);
  }

  protected onSelectedViewChange(view: 'day' | 'week') {
    this.preferredView.set(view);
    this.setStoredPreferredView(view);
  }

  protected onModeChange(mode: 'calendar' | 'list') {
    this.viewMode.set(mode);
    this.setStoredViewMode(mode);
  }

  private getStoredPreferredView(): 'day' | 'week' {
    const storedView = this.storage()?.getItem(PREFERRED_VIEW_STORAGE_KEY);
    return storedView === 'day' ? 'day' : 'week';
  }

  private setStoredPreferredView(view: 'day' | 'week') {
    this.storage()?.setItem(PREFERRED_VIEW_STORAGE_KEY, view);
  }

  private getStoredShowWeekends() {
    return this.storage()?.getItem(SHOW_WEEKENDS_STORAGE_KEY) === 'true';
  }

  private setStoredShowWeekends(showWeekends: boolean) {
    this.storage()?.setItem(SHOW_WEEKENDS_STORAGE_KEY, String(showWeekends));
  }

  private getStoredViewMode(): 'calendar' | 'list' {
    const storedMode = this.storage()?.getItem(VIEW_MODE_STORAGE_KEY);
    return storedMode === 'list' ? 'list' : 'calendar';
  }

  private setStoredViewMode(mode: 'calendar' | 'list') {
    this.storage()?.setItem(VIEW_MODE_STORAGE_KEY, mode);
  }

  private storage() {
    return typeof localStorage === 'undefined' ? null : localStorage;
  }
}
