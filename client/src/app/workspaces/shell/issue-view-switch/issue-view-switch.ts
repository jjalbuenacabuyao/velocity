import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideAppWindow,
  lucideMaximize2,
  lucidePanelRight,
} from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import {
  AS_PAGE,
  IssueOverlay,
  IssueView,
} from '@core/navigation/issue-overlay';
import { Issue } from '@_shared/types';

/** Moves the issue on screen to another view, which the next ones open in too. */
@Component({
  selector: 'vel-issue-view-switch',
  imports: [HlmButtonImports, HlmTooltipImports, NgIcon, RouterLink],
  providers: [
    provideIcons({ lucideAppWindow, lucideMaximize2, lucidePanelRight }),
  ],
  templateUrl: './issue-view-switch.html',
  host: { class: 'flex shrink-0 items-center' },
})
export class IssueViewSwitch {
  private readonly overlay = inject(IssueOverlay);

  readonly issue = input.required<Issue>();
  /** The view it is in now. */
  readonly view = input.required<IssueView>();

  protected readonly asPage = AS_PAGE;
  protected readonly pageRoute = computed(() => {
    const { id, workspaceId, teamId } = this.issue();
    return ['/workspaces', workspaceId, 'teams', teamId, 'issues', id];
  });

  protected choose(view: IssueView) {
    this.overlay.preferred.set(view);
    if (this.view() === 'page') this.overlay.leavePage(this.issue());
  }

  protected choosePage({ ctrlKey, metaKey, shiftKey }: MouseEvent) {
    // A new tab or window leaves this one as it is.
    if (ctrlKey || metaKey || shiftKey) return;

    this.overlay.preferred.set('page');
  }
}
