import { Component } from '@angular/core';
import { ScrumsheetCalendar } from './components/scrumsheet-calendar/scrumsheet-calendar';
import { NavigationComponent } from '../../navigation/navigation.component';

@Component({
  selector: 'vel-scrumsheet',
  imports: [ScrumsheetCalendar, NavigationComponent],
  templateUrl: './scrumsheet.html',
  styleUrl: './scrumsheet.css',
  host: {
    class: 'grow min-h-0'
  }
})
export class Scrumsheet {

}
