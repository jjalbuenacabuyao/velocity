import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { RouteProgressBar } from './route-progress-bar/route-progress-bar';
import { ThemeStore } from './libs/ui/theme/theme';

@Component({
  selector: 'vel-root',
  imports: [RouterOutlet, RouteProgressBar],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  private readonly themeStore = inject(ThemeStore);

  private readonly syncThemeClass = effect(() => {
    document.documentElement.classList.toggle(
      'dark',
      this.themeStore.theme() === 'dark',
    );
  });
}
