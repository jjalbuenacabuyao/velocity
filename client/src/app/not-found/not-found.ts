import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  input,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { Logo } from '@_shared/ui-widgets/logo/logo';

@Component({
  selector: 'vel-not-found',
  imports: [HlmButtonImports, RouterLink, Logo],
  templateUrl: './not-found.html',
  styleUrl: './not-found.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.role]': 'inline() ? null : "main"' },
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
