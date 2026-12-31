import {
  Component,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  viewChild,
} from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideX } from '@ng-icons/lucide';
import { BrnDialogState } from '@spartan-ng/brain/dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSheet, HlmSheetImports } from '@spartan-ng/helm/sheet';
import { injectQuery } from '@tanstack/angular-query';
import { IssueOverlay } from '@core/navigation/issue-overlay';
import { IssueQuery } from '@core/queries';
import { Favorite } from '@_shared/types';
import { FavoriteButton } from '@_shared/ui-widgets/favorite-button/favorite-button';
import { Issue } from '../../../teams/issue/issue';
import { IssueViewSwitch } from '../issue-view-switch/issue-view-switch';

@Component({
  selector: 'vel-issue-overlay',
  imports: [
    FavoriteButton,
    HlmButtonImports,
    HlmSheetImports,
    Issue,
    IssueViewSwitch,
    NgIcon,
  ],
  providers: [provideIcons({ lucideX })],
  templateUrl: './issue-overlay.html',
})
export class IssueOverlayPanel {
  private readonly issueQueryService = inject(IssueQuery);
  protected readonly overlay = inject(IssueOverlay);

  private readonly sheet = viewChild.required(HlmSheet);
  readonly workspaceId = input.required<string>();

  // On every navigation rather than through [state], because the back button
  // closes all dialogs and may be going to another issue. Later, because a
  // dialog can't open inside an effect.
  private readonly followUrl = effect(() => {
    const isOpened = this.overlay.issueId() !== null;

    queueMicrotask(() => {
      if (isOpened) this.sheet().open();
      else this.sheet().close();
    });
  });

  // Still the last one while it slides out.
  protected readonly issueId = linkedSignal<string | null, string>({
    source: this.overlay.issueId,
    computation: (issueId, previous) => issueId ?? previous?.value ?? '',
  });

  private readonly issueQuery = injectQuery(() => ({
    ...this.issueQueryService.getIssueById(this.workspaceId(), this.issueId()),
    enabled: this.issueId() !== '',
  }));
  protected readonly issue = this.issueQuery.data;

  protected readonly favorite = computed<Favorite | null>(() => {
    const issue = this.issue();

    return issue
      ? {
          type: 'issue',
          id: issue.id,
          teamId: issue.teamId,
          title: issue.title,
        }
      : null;
  });

  protected onStateChanged(state: BrnDialogState) {
    if (state === 'closed') this.overlay.close();
  }
}
