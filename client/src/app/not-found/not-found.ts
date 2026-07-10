import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  input,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideCommand } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';

@Component({
  selector: 'vel-not-found',
  imports: [HlmButtonImports, RouterLink, NgIcon],
  providers: [provideIcons({ lucideCommand })],
  templateUrl: './not-found.html',
  styleUrl: './not-found.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotFound {
  readonly inline = input(false, { transform: booleanAttribute });
  readonly heading = input('We couldn’t find that page');
  readonly description = input(
    'The link may be broken, or the page may have moved. Check the URL, or head back to your workspace.',
  );

  goBack() {
    window.history.back();
  }
}
