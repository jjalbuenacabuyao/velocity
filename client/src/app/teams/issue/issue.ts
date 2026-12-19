import {
  Component,
  computed,
  ElementRef,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { IssueQuery } from '@core/queries';
import { injectIssueRealtime } from '@core/realtime';
import { injectMutation, injectQuery } from '@tanstack/angular-query';
import { IssueTitleInput } from './issue-title-input/issue-title-input';
import { ParentIssueLink } from './parent-issue-link/parent-issue-link';
import { HlmResizableImports } from '@spartan-ng/helm/resizable';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmIconImports } from '@spartan-ng/helm/icon';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideSlidersHorizontal } from '@ng-icons/lucide';
import { storage } from '@signality/core/browser/storage';
import { elementSize } from '@signality/core/elements';
import { IssueDescriptionInput } from './issue-description-input/issue-description-input';
import { IssueAttachments } from './issue-attachments/issue-attachments';
import { IssueMutation } from '@core/mutations';
import { UpdateIssueRequest } from '@_shared/types';
import { SubIssues } from './sub-issues/sub-issues';
import { IssueActivityFeed } from './issue-activity-feed/issue-activity-feed';
import { IssueProperties } from './issue-properties/issue-properties';
import { IssueRelations } from './issue-relations/issue-relations';
import { NotFound } from '../../not-found/not-found';
import { BreakpointService } from '@_shared/utils';
import { injectPageTitle } from '@core/navigation/page-title';

@Component({
  selector: 'vel-issue',
  imports: [
    IssueTitleInput,
    ParentIssueLink,
    HlmResizableImports,
    IssueDescriptionInput,
    IssueAttachments,
    SubIssues,
    IssueActivityFeed,
    IssueProperties,
    IssueRelations,
    HlmSkeletonImports,
    HlmSheetImports,
    HlmButtonImports,
    HlmIconImports,
    NgIcon,
    NotFound,
  ],
  providers: [provideIcons({ lucideSlidersHorizontal })],
  templateUrl: './issue.html',
  styleUrl: './issue.css',
  host: {
    class: 'block h-full',
  },
})
export class Issue {
  readonly inDialog = input(false);

  private issueQueryService = inject(IssueQuery);
  private issueMutationService = inject(IssueMutation);
  private readonly realtimeIssues = injectIssueRealtime();
  private readonly breakpoint = inject(BreakpointService);
  readonly isMobile = this.breakpoint.isMobile;

  readonly workspaceId = input.required<string>();
  readonly issueId = input.required<string>();

  readonly issueQuery = injectQuery(() => ({
    ...this.issueQueryService.getIssueById(this.workspaceId(), this.issueId()),
  }));
  readonly issue = this.issueQuery.data;
  readonly panelLayout = storage('velocity:issue-panel-layout', [70, 30]);

  private readonly syncPageTitle = injectPageTitle(() => {
    const issue = this.issue();

    return issue && `${issue.issueKey} | ${issue.title}`;
  });

  private static readonly SIDEBAR_MIN_PX = 300;
  private static readonly SIDEBAR_MAX_PX = 380;

  private readonly resizeGroup =
    viewChild<ElementRef<HTMLElement>>('resizeGroup');
  private readonly groupSize = elementSize(this.resizeGroup);

  readonly sidebarMinSize = computed(() =>
    this.pxToPct(Issue.SIDEBAR_MIN_PX, 25),
  );
  readonly sidebarMaxSize = computed(() =>
    this.pxToPct(Issue.SIDEBAR_MAX_PX, 40),
  );

  protected readonly skeletonPropertyRows = [0, 1, 2, 3, 4];

  readonly issueMutation = injectMutation(() => ({
    ...this.issueMutationService.update(this.workspaceId(), this.issueId()),
  }));

  updateIssue(req: UpdateIssueRequest) {
    this.issueMutation.mutate(req);
  }

  private pxToPct(px: number, fallback: number) {
    const width = this.groupSize().width;
    return width > 0 ? Math.min(100, (px / width) * 100) : fallback;
  }
}
