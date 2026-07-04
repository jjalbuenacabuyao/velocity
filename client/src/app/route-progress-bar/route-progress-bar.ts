import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationStart,
  Router,
} from '@angular/router';

// Delay before showing the bar, so fast navigations never flash it.
const SHOW_DELAY_MS = 100;
// How often the bar trickles toward (but never reaches) 90% while waiting.
const TRICKLE_INTERVAL_MS = 200;
// How long the bar stays at 100% before fading out, so completion is visible.
const HIDE_DELAY_MS = 200;

@Component({
  selector: 'vel-route-progress-bar',
  imports: [],
  templateUrl: './route-progress-bar.html',
  styleUrl: './route-progress-bar.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RouteProgressBar {
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly visible = signal(false);
  protected readonly progress = signal(0);

  private showTimeout?: ReturnType<typeof setTimeout>;
  private trickleInterval?: ReturnType<typeof setInterval>;
  private hideTimeout?: ReturnType<typeof setTimeout>;

  constructor() {
    this.router.events
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((event) => {
        if (event instanceof NavigationStart) {
          this.start();
        } else if (
          event instanceof NavigationEnd ||
          event instanceof NavigationCancel ||
          event instanceof NavigationError
        ) {
          this.finish();
        }
      });
  }

  private start() {
    clearTimeout(this.showTimeout);
    clearInterval(this.trickleInterval);
    clearTimeout(this.hideTimeout);

    this.showTimeout = setTimeout(() => {
      this.visible.set(true);
      this.progress.set(20);
      this.trickleInterval = setInterval(() => {
        this.progress.update((p) => p + (90 - p) * 0.1);
      }, TRICKLE_INTERVAL_MS);
    }, SHOW_DELAY_MS);
  }

  private finish() {
    clearTimeout(this.showTimeout);
    clearInterval(this.trickleInterval);

    if (!this.visible()) return;

    this.progress.set(100);
    this.hideTimeout = setTimeout(() => {
      this.visible.set(false);
      this.progress.set(0);
    }, HIDE_DELAY_MS);
  }
}
