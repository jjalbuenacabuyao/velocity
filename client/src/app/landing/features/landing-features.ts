import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideKanban,
  lucideMessageSquare,
  lucideRadioTower,
  lucideTags,
  lucideTarget,
  lucideUsers,
} from '@ng-icons/lucide';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { Reveal } from '../reveal';

type Feature = {
  icon: string;
  title: string;
  description: string;
};

@Component({
  selector: 'vel-landing-features',
  imports: [HlmCardImports, NgIcon, Reveal],
  providers: [
    provideIcons({
      lucideKanban,
      lucideTarget,
      lucideRadioTower,
      lucideTags,
      lucideMessageSquare,
      lucideUsers,
    }),
  ],
  templateUrl: './landing-features.html',
  styleUrl: './landing-features.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LandingFeatures {
  // Every entry maps to something the app actually ships today.
  protected readonly features: readonly Feature[] = [
    {
      icon: 'lucideKanban',
      title: 'Board and list views',
      description:
        'Group by status, priority, assignee, or project. Drag issues between columns. Save a view and come back to it.',
    },
    {
      icon: 'lucideTarget',
      title: 'Sprints and planning',
      description:
        'Plan sprints on a dedicated planning board, track story points, and give each sprint its own statuses.',
    },
    {
      icon: 'lucideRadioTower',
      title: 'Realtime by default',
      description:
        'Issue updates and notifications arrive over a live connection. No refresh button.',
    },
    {
      icon: 'lucideTags',
      title: 'Configurable to your process',
      description:
        'Define your own statuses, priorities, and tags per workspace instead of bending to someone else’s workflow.',
    },
    {
      icon: 'lucideMessageSquare',
      title: 'Discussion and history',
      description:
        'Comments on every issue, plus an activity log of every field change and who made it.',
    },
    {
      icon: 'lucideUsers',
      title: 'Teams and projects',
      description:
        'Organize issues by team, roll them up into projects, and subscribe to only the ones you care about.',
    },
  ];
}
