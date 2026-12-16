import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { params, title } from '@signality/core';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { HlmIconImports } from '@spartan-ng/helm/icon';
import { provideIcons } from '@ng-icons/core';
import { lucideFileText, lucideSearch } from '@ng-icons/lucide';
import { DateTime } from 'luxon';
import { CurrentUserQuery, PageQuery, TeamQuery } from '@core/queries';
import { injectTeamPermissions } from '@core/permissions/team-permission';
import { EmptyState } from '@_shared/ui-widgets/empty-state/empty-state';
import { UserAvatar } from '@_shared/ui-widgets/user-avatar/user-avatar';
import { PageSummary } from '@_shared/types';
import { NewPagePopover } from './new-page-popover/new-page-popover';
import { DeletePageAlertDialog } from './delete-page-alert-dialog/delete-page-alert-dialog';

/**
 * Serves both page scopes. The presence of `teamId` on the route is the only
 * difference: with it this lists a team's pages, without it the workspace's.
 */
@Component({
  selector: 'vel-pages',
  imports: [
    RouterLink,
    HlmTableImports,
    HlmButtonImports,
    HlmInputGroupImports,
    HlmIconImports,
    HlmSkeletonImports,
    EmptyState,
    UserAvatar,
    NewPagePopover,
    DeletePageAlertDialog,
  ],
  templateUrl: './pages.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [provideIcons({ lucideSearch })],
})
export class Pages {
  private readonly routeParams = params<{
    workspaceId: string;
    teamId?: string;
  }>();
  private readonly pageQueryService = inject(PageQuery);
  private readonly teamQueryService = inject(TeamQuery);
  private readonly currentUserQueryService = inject(CurrentUserQuery);

  protected readonly workspaceId = computed(
    () => this.routeParams().workspaceId,
  );
  protected readonly teamId = computed(() => this.routeParams().teamId);

  private readonly permissions = injectTeamPermissions();
  private readonly meQuery = injectQuery(() => ({
    ...this.currentUserQueryService.getMe(),
  }));

  protected readonly fileIcon = lucideFileText;
  protected readonly skeletonRows = [0, 1, 2, 3, 4, 5];

  readonly pagesQuery = injectQuery(() => {
    const workspaceId = this.workspaceId();
    const teamId = this.teamId();

    return teamId === undefined
      ? {
          ...this.pageQueryService.getWorkspacePages(workspaceId ?? ''),
          enabled: workspaceId !== undefined,
        }
      : {
          ...this.pageQueryService.getTeamPages(workspaceId ?? '', teamId),
          enabled: workspaceId !== undefined,
        };
  });
  readonly pages = this.pagesQuery.data;

  private readonly teamQuery = injectQuery(() => ({
    ...this.teamQueryService.getTeamById(
      this.workspaceId() ?? '',
      this.teamId() ?? '',
    ),
    enabled: this.workspaceId() !== undefined && this.teamId() !== undefined,
  }));

  readonly search = signal('');

  readonly filteredPages = computed(() => {
    const pages = this.pages();
    if (!pages) return [];

    const search = this.search().trim().toLowerCase();
    if (search === '') return pages;

    return pages.filter((page) => page.title.toLowerCase().includes(search));
  });

  private readonly pageTitle = title();
  private readonly syncPageTitle = effect(() => {
    const team = this.teamQuery.data();

    this.pageTitle.set(team ? `${team.teamCode} | Pages` : 'Pages');
  });

  updateSearch(value: string) {
    this.search.set(value);
  }

  /** Who touched it last — the editor if there has been one, else the author.  */
  lastEditor(page: PageSummary) {
    return page.updatedBy ?? page.createdBy;
  }

  formatUpdatedAt(updatedAt: string) {
    return DateTime.fromISO(updatedAt).toRelative();
  }

  /** Mirrors the server rule: author, team lead, or workspace admin. */
  canDelete(page: PageSummary) {
    if (this.permissions.isAdmin()) return true;
    if (page.createdById === this.meQuery.data()?.id) return true;

    return (
      this.teamId() !== undefined && this.permissions.teamRole() === 'lead'
    );
  }

  pageRoute(pageId: string) {
    const teamId = this.teamId();

    return teamId === undefined
      ? ['/workspaces', this.workspaceId(), 'pages', pageId]
      : ['/workspaces', this.workspaceId(), 'teams', teamId, 'pages', pageId];
  }
}
