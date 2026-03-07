import { Component } from '@angular/core';
import { ScrumsheetCalendar } from './scrumsheet-calendar/scrumsheet-calendar';
import { Navigation } from '@_ui/navigation/navigation';

@Component({
  selector: 'vel-scrumsheet',
  imports: [ScrumsheetCalendar, Navigation],
  templateUrl: './scrumsheet.html',
  styleUrl: './scrumsheet.css',
  host: {
    class: 'grow min-h-0',
  },
})
export class Scrumsheet {}
