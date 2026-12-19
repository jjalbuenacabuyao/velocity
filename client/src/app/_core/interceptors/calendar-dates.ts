import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { map } from 'rxjs';
import { withCalendarDates } from '@_shared/utils/calendar-dates';

export const calendarDates: HttpInterceptorFn = (req, next) =>
  next(req).pipe(
    map((event) =>
      event instanceof HttpResponse
        ? event.clone({ body: withCalendarDates(event.body) })
        : event,
    ),
  );
