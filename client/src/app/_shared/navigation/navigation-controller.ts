import { Injectable, computed, signal } from '@angular/core';
import { MatSidenav } from '@angular/material/sidenav';

@Injectable({ providedIn: 'root' })
export class NavigationController {
  private readonly drawer = signal<MatSidenav | null>(null);
  private readonly handset = signal(false);

  readonly showToggle = computed(() => this.drawer() !== null && this.handset());

  register(drawer: MatSidenav | null) {
    this.drawer.set(drawer);
  }

  unregister(drawer: MatSidenav | null) {
    if (this.drawer() === drawer) {
      this.drawer.set(null);
    }
  }

  setHandset(isHandset: boolean) {
    this.handset.set(isHandset);
  }

  async toggle() {
    await this.drawer()?.toggle();
  }
}
