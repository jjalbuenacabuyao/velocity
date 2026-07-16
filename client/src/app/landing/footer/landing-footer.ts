import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Logo } from '../../libs/ui/logo/logo';

@Component({
  selector: 'vel-landing-footer',
  imports: [RouterLink, Logo],
  templateUrl: './landing-footer.html',
  styleUrl: './landing-footer.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LandingFooter {
  protected readonly year = new Date().getFullYear();
}
