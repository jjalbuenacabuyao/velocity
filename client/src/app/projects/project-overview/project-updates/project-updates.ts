import { Component, computed, inject, input } from '@angular/core';
import { injectQuery } from '@tanstack/angular-query';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { CurrentUserQuery, ProjectUpdateQuery } from '@core/queries';
import { ProjectHealth } from '@_shared/types';
import { ProjectUpdateComposer } from '../project-update-composer/project-update-composer';
import { ProjectUpdateItem } from '../project-update-item/project-update-item';

/** What the people running the project say about how it is going. */
@Component({
  selector: 'vel-project-updates',
  imports: [HlmSkeletonImports, ProjectUpdateComposer, ProjectUpdateItem],
  templateUrl: './project-updates.html',
  styleUrl: '../../../_shared/styles/timeline.css',
})
export class ProjectUpdates {
  readonly workspaceId = input.required<string>();
  readonly projectId = input.required<string>();
  /** The project's health, for until its updates have arrived. */
  readonly health = input<ProjectHealth>();
  /** Whether the user runs the project, and so may post updates on it. */
  readonly canPost = input(false);

  private readonly projectUpdateQuery = inject(ProjectUpdateQuery);
  private readonly currentUserQuery = inject(CurrentUserQuery);

  protected readonly skeletonRows = [0, 1, 2];

  protected readonly updatesQuery = injectQuery(() =>
    this.projectUpdateQuery.getProjectUpdates(
      this.workspaceId(),
      this.projectId(),
    ),
  );
  protected readonly latestHealth = computed(() => {
    const updates = this.updatesQuery.data();

    return updates ? updates[0]?.health : this.health();
  });
  protected readonly meQuery = injectQuery(() => this.currentUserQuery.getMe());
}
