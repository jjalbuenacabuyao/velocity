import { inject, Service } from '@angular/core';
import { PreloadingStrategy, Route } from '@angular/router';
import { Session } from '@core/auth';
import { catchError, Observable, of } from 'rxjs';

/** Fetches the routes marked `preload` early, for someone who isn't signed in. */
@Service()
export class GuestPreloading implements PreloadingStrategy {
  private readonly session = inject(Session);

  preload(route: Route, load: () => Observable<unknown>): Observable<unknown> {
    if (!route.data?.['preload'] || !this.session.isKnownGuest()) {
      return of(null);
    }

    return load().pipe(catchError(() => of(null)));
  }
}
