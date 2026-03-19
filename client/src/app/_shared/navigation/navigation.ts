import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component, effect, inject, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatSidenav, MatSidenavModule } from '@angular/material/sidenav';
import { map } from 'rxjs/operators';
import { NavigationController } from './navigation-controller';

@Component({
  selector: 'vel-navigation',
  templateUrl: './navigation.html',
  styleUrl: './navigation.scss',
  imports: [MatSidenavModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Navigation {
  private readonly breakpointObserver = inject(BreakpointObserver);
  private readonly navigationController = inject(NavigationController);

  protected readonly isHandsetOrTablet = toSignal(
    this.breakpointObserver
      .observe([Breakpoints.Handset, Breakpoints.Tablet])
      .pipe(map((result) => result.matches)),
    { initialValue: false },
  );

  protected readonly drawer = viewChild<MatSidenav>('drawer');

  private readonly syncNavigationState = effect(() => {
    this.navigationController.setHandset(this.isHandsetOrTablet());
  });

  private readonly syncDrawer = effect((onCleanup) => {
    const drawer = this.drawer() ?? null;
    this.navigationController.register(drawer);

    onCleanup(() => {
      this.navigationController.unregister(drawer);
    });
  });
}
