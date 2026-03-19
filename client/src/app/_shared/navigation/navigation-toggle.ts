import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { NavigationController } from './navigation-controller';

@Component({
  selector: 'vel-navigation-toggle',
  imports: [MatButtonModule, MatIconModule],
  host: {
    '[style.display]': "navigation.showToggle() ? 'contents' : 'none'",
  },
  template: `
    @if (navigation.showToggle()) {
      <button type="button" aria-label="Toggle sidenav" matIconButton (click)="navigation.toggle()">
        <mat-icon>menu</mat-icon>
      </button>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NavigationToggle {
  protected readonly navigation = inject(NavigationController);
}
