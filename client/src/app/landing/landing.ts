import { ChangeDetectionStrategy, Component } from '@angular/core';
import { LandingNav } from './nav/landing-nav';
import { LandingHero } from './hero/landing-hero';
import { LandingFeatures } from './features/landing-features';
import { LandingFaq } from './faq/landing-faq';
import { LandingCta } from './cta/landing-cta';
import { LandingFooter } from './footer/landing-footer';

@Component({
  selector: 'vel-landing',
  imports: [
    LandingNav,
    LandingHero,
    LandingFeatures,
    LandingFaq,
    LandingCta,
    LandingFooter,
  ],
  templateUrl: './landing.html',
  styleUrl: './landing.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Landing {}
