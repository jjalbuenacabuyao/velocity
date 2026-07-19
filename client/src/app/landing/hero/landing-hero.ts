import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideArrowRight } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { BoardMock } from './board-mock/board-mock';

@Component({
  selector: 'vel-landing-hero',
  imports: [HlmButtonImports, RouterLink, NgIcon, BoardMock],
  providers: [provideIcons({ lucideArrowRight })],
  templateUrl: './landing-hero.html',
  styleUrl: './landing-hero.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LandingHero {}
