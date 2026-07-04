import { Component, signal } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucidePlus, lucideSearch } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmIconImports } from '@spartan-ng/helm/icon';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { storage } from '@signality/core/browser/storage';
import { NewSprintDialog } from './new-sprint-dialog/new-sprint-dialog';
import { SprintGroup } from './sprint-group/sprint-group';
import { TeamSprintsViewSettings } from './team-sprints-view-settings/team-sprints-view-settings';
import {
  DEFAULT_SPRINT_VIEW_SETTINGS,
  normalizeSprintViewSettings,
  SprintViewSettings,
} from './team-sprints-view-settings/sprint-view-settings';

@Component({
  selector: 'vel-team-sprints',
  imports: [
    HlmButtonImports,
    HlmIconImports,
    HlmInputGroupImports,
    NgIcon,
    NewSprintDialog,
    SprintGroup,
    TeamSprintsViewSettings,
  ],
  templateUrl: './team-sprints.html',
  styleUrl: './team-sprints.css',
  providers: [provideIcons({ lucidePlus, lucideSearch })],
})
export class TeamSprints {
  readonly viewSettings = storage<SprintViewSettings>(
    'velocity:sprint-view-settings',
    DEFAULT_SPRINT_VIEW_SETTINGS,
    {
      mergeResolver: (storedValue) => normalizeSprintViewSettings(storedValue),
    },
  );

  readonly search = signal('');

  updateSearch(value: string) {
    this.search.set(value);
  }
}
