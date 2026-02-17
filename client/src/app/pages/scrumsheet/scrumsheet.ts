import { Component } from '@angular/core';
import { ScrumsheetCalendar } from './components/scrumsheet-calendar/scrumsheet-calendar';

@Component({
  selector: 'vel-scrumsheet',
  imports: [ScrumsheetCalendar],
  templateUrl: './scrumsheet.html',
  styleUrl: './scrumsheet.css',
  host: {
    class: 'grow min-h-0'
  }
})
export class Scrumsheet {

}
