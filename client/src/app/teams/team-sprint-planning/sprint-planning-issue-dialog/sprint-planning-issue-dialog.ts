import {
  Component,
  computed,
  effect,
  inject,
  untracked,
  viewChild,
  input,
} from '@angular/core';
import { Router } from '@angular/router';
import { HlmDialogImports, HlmDialog } from '@spartan-ng/helm/dialog';
import { Issue } from '../../issue/issue';

@Component({
  selector: 'vel-sprint-planning-issue-dialog',
  imports: [HlmDialogImports, Issue],
  templateUrl: './sprint-planning-issue-dialog.html',
})
export class SprintPlanningIssueDialog {
  private readonly router = inject(Router);

  private readonly dialog = viewChild.required(HlmDialog);
  readonly workspaceId = input.required<string>();
  readonly teamId = input.required<string>();
  readonly issueId = input.required<string>();

  // Absolute, not relative (`['..','..']`) — `issues/:issueId` is one route
  // config entry spanning two URL segments, so relative `..` navigation from
  // it is ambiguous/fragile (observed leaking a literal '..' into the params
  // signal mid-navigation, which briefly reopened the dialog right after
  // closing it).
  private readonly parentUrl = computed(() => [
    '/workspaces',
    this.workspaceId(),
    'teams',
    this.teamId(),
    'sprint-planning',
  ]);

  // Angular's router reuses this component instance across consecutive
  // activations of the same route (e.g. close -> navigate to the parent ->
  // click another issue -> navigate back here) rather than destroying and
  // recreating it, so `ngAfterViewInit` only ever fires once per instance —
  // opening the dialog needs to react to the route param every time instead.
  // `dialog().open()` internally creates its own effect (for the overlay's
  // injector), which Angular forbids doing synchronously from inside another
  // effect (NG0602) — deferring past the current microtask sidesteps that.
  private readonly openOnRouteActive = effect(() => {
    const issueId = this.issueId();
    if (!issueId) return;

    untracked(() => {
      queueMicrotask(() => {
        if (this.dialog().stateComputed() !== 'open') {
          this.dialog().open();
        }
      });
    });
  });

  onClosed() {
    void this.router.navigate(this.parentUrl(), {
      queryParamsHandling: 'preserve',
    });
  }
}
