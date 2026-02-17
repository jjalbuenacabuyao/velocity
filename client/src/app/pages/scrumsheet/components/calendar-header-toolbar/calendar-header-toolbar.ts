import { DatePipe } from '@angular/common';
import { Component, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { CalendarApi } from '@fullcalendar/core';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatButtonToggleModule } from '@angular/material/button-toggle';

@Component({
  selector: 'vel-calendar-header-toolbar',
  imports: [MatButtonModule, MatIconModule, DatePipe, MatTooltipModule, MatButtonToggleModule],
  templateUrl: './calendar-header-toolbar.html',
  styleUrl: './calendar-header-toolbar.scss',
})
export class CalendarHeaderToolbar {
  calendarApi = input<CalendarApi | null>();
  calendarDate = input.required<Date>();
}
