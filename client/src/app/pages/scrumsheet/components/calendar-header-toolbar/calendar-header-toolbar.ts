import { DatePipe } from '@angular/common';
import { Component, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { CalendarApi } from '@fullcalendar/core';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatButtonToggleChange, MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatCheckboxModule } from '@angular/material/checkbox';

@Component({
  selector: 'vel-calendar-header-toolbar',
  imports: [
    MatButtonModule,
    MatIconModule,
    DatePipe,
    MatTooltipModule,
    MatButtonToggleModule,
    MatCheckboxModule,
  ],
  templateUrl: './calendar-header-toolbar.html',
  styleUrl: './calendar-header-toolbar.scss',
})
export class CalendarHeaderToolbar {
  calendarApi = input<CalendarApi | null>();
  calendarDate = input.required<Date>();

  protected prefferedView = signal<'day' | 'week'>('week');

  onSelectedViewChange(event: MatButtonToggleChange) {
    if (event.value === 'day') {
      this.calendarApi()?.changeView('timeGridDay');
    } else if (event.value === 'week') {
      this.calendarApi()?.changeView('timeGridWeek');
    }
  }
}
