import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideArrowRight } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { Reveal } from '../reveal';

@Component({
  selector: 'vel-landing-cta',
  imports: [HlmButtonImports, RouterLink, NgIcon, Reveal],
  providers: [provideIcons({ lucideArrowRight })],
  templateUrl: './landing-cta.html',
  styleUrl: './landing-cta.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LandingCta {}
