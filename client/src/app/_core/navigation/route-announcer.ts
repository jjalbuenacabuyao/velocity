import { LiveAnnouncer } from '@angular/cdk/a11y';
import { DOCUMENT, inject, Service } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, NavigationStart, Router } from '@angular/router';
import {
  debounceTime,
  filter,
  map,
  Observable,
  of,
  startWith,
  switchMap,
  take,
  tap,
  timeout,
} from 'rxjs';

const SETTLE_MS = 400;
const MAX_WAIT_MS = 5000;
const pathOf = (url: string) => url.split(/[?#]/)[0];

@Service()
export class RouteAnnouncer {
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly liveAnnouncer = inject(LiveAnnouncer);

  private path: string | null = null;
  private titleBefore = this.document.title;

  // Pages set their title once their data is in, so the announcement waits for
  // the title to stop changing. The first navigation is the page load, which a
  // screen reader already announces, and a change of query alone isn't a page.
  private readonly announce = this.router.events
    .pipe(
      tap((event) => {
        if (event instanceof NavigationStart) {
          this.titleBefore = this.document.title;
        }
      }),
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => pathOf(event.urlAfterRedirects)),
      filter((path) => {
        const moved = this.path !== null && path !== this.path;
        this.path = path;
        return moved;
      }),
      switchMap(() => this.settledTitle()),
      takeUntilDestroyed(),
    )
    .subscribe((title) => this.liveAnnouncer.announce(title));

  private settledTitle(): Observable<string> {
    return this.titleChanges().pipe(
      startWith(false),
      debounceTime(SETTLE_MS),
      filter((changed) => changed || this.document.title !== this.titleBefore),
      take(1),
      map(() => this.document.title),
      timeout({ first: MAX_WAIT_MS, with: () => of(this.headingOrTitle()) }),
    );
  }

  private titleChanges(): Observable<true> {
    return new Observable<true>((subscriber) => {
      const title = this.document.querySelector('title');
      if (!title) {
        return;
      }

      const observer = new MutationObserver(() => subscriber.next(true));
      observer.observe(title, {
        childList: true,
        characterData: true,
        subtree: true,
      });

      return () => observer.disconnect();
    });
  }

  private headingOrTitle(): string {
    return (
      this.document.querySelector('h1')?.textContent?.trim() ||
      this.document.title
    );
  }
}
