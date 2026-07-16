import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideMoon, lucideSun } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { Logo } from '../../libs/ui/logo/logo';
import { ThemeStore } from '../../libs/ui/theme/theme';

@Component({
  selector: 'vel-landing-nav',
  imports: [HlmButtonImports, RouterLink, NgIcon, Logo],
  providers: [provideIcons({ lucideMoon, lucideSun })],
  templateUrl: './landing-nav.html',
  styleUrl: './landing-nav.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LandingNav {
  private readonly themeStore = inject(ThemeStore);

  protected readonly isDark = computed(
    () => this.themeStore.theme() === 'dark',
  );

  protected toggleTheme() {
    this.themeStore.theme.set(this.isDark() ? 'light' : 'dark');
  }
}
