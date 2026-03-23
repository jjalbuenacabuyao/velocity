import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Theme, ThemeMode } from './core/services/theme';

@Component({
  selector: 'vel-root',
  imports: [RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  private readonly theme = inject(Theme);

  constructor() {
    effect(() => {
      this.applyTheme(this.theme.themeMode());
    });
  }

  private applyTheme(theme: ThemeMode) {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }
}
