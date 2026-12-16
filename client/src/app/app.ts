import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { HlmToaster } from '@spartan-ng/helm/sonner';
import { RouteProgressBar } from './route-progress-bar/route-progress-bar';
import { ThemeStore } from '@_shared/ui-widgets/theme/theme';

@Component({
  selector: 'vel-root',
  imports: [RouterOutlet, RouteProgressBar, HlmToaster],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  private readonly themeStore = inject(ThemeStore);
  protected readonly theme = this.themeStore.theme;

  private readonly syncThemeClass = effect(() => {
    document.documentElement.classList.toggle(
      'dark',
      this.themeStore.theme() === 'dark',
    );
  });
}
