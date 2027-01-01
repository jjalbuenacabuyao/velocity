import {
  afterRenderEffect,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  untracked,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { elementSize } from '@signality/core/elements';
import { storage } from '@signality/core/browser/storage';
import { injectQuery } from '@tanstack/angular-query';
import { NgIcon } from '@ng-icons/core';
import { lucideChartGantt, lucideFolder } from '@ng-icons/lucide';
import { DateTime } from 'luxon';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmToggleGroupImports } from '@spartan-ng/helm/toggle-group';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { injectPageTitle } from '@core/navigation/page-title';
import { injectManagedTeams } from '@core/permissions/managed-teams';
import { RoadmapQuery } from '@core/queries';
import { injectIssueRealtime } from '@core/realtime';
import { ShortDatePipe } from '@_shared/pipes';
import { projectHealthMeta, shortDate, shortDateRange } from '@_shared/utils';
import { EmptyState } from '@_shared/ui-widgets/empty-state/empty-state';
import { NewProjectPopover } from '../new-project-popover/new-project-popover';
import { ProjectsViewSwitch } from '../projects-view-switch/projects-view-switch';
import {
  layOutRoadmap,
  ROADMAP_ZOOMS,
  RoadmapBar,
  RoadmapZoom,
} from './roadmap-layout';

/** Every project of the workspace on one timeline. */
@Component({
  selector: 'vel-roadmap',
  imports: [
    EmptyState,
    HlmButtonImports,
    HlmSkeletonImports,
    HlmToggleGroupImports,
    HlmTooltipImports,
    NewProjectPopover,
    NgIcon,
    ProjectsViewSwitch,
    RouterLink,
    ShortDatePipe,
  ],
  templateUrl: './roadmap.html',
  host: { class: 'flex h-full min-h-0 flex-col' },
})
export class Roadmap {
  readonly workspaceId = input.required<string>();

  private readonly roadmapQueryService = inject(RoadmapQuery);
  private readonly realtimeIssues = injectIssueRealtime();
  private readonly managedTeams = injectManagedTeams();
  private readonly syncPageTitle = injectPageTitle(() => 'Roadmap');

  protected readonly icon = lucideChartGantt;
  protected readonly projectIcon = lucideFolder;
  protected readonly healthMeta = projectHealthMeta;
  protected readonly zooms = ROADMAP_ZOOMS;
  protected readonly skeletonRows = [0, 1, 2, 3, 4, 5];

  protected readonly zoom = storage<RoadmapZoom>(
    'velocity:roadmap-zoom',
    'month',
  );

  protected readonly canCreate = computed(
    () => !!this.managedTeams.teams()?.length,
  );

  protected readonly roadmapQuery = injectQuery(() =>
    this.roadmapQueryService.getRoadmap(this.workspaceId()),
  );

  private readonly scroller = viewChild<ElementRef<HTMLElement>>('scroller');
  private readonly nameColumn =
    viewChild<ElementRef<HTMLElement>>('nameColumn');
  private readonly scrollerSize = elementSize(this.scroller);
  private readonly nameColumnSize = elementSize(this.nameColumn);

  protected readonly layout = computed(() =>
    layOutRoadmap(
      this.roadmapQuery.data() ?? [],
      this.zoom(),
      DateTime.now(),
      Math.max(0, this.scrollerSize().width - this.nameColumnSize().width),
    ),
  );
  protected readonly isGrouped = computed(
    () => this.layout().groups.length > 1,
  );

  // Once for each zoom, so that a refetch doesn't take the reader back.
  private centredFor: RoadmapZoom | null = null;
  private readonly centreOnToday = afterRenderEffect(() => {
    const zoom = this.zoom();
    if (!this.scroller() || this.scrollerSize().width === 0) return;
    if (this.centredFor === zoom) return;

    this.centredFor = zoom;
    untracked(() => this.scrollToToday());
  });

  protected selectZoom(value: unknown) {
    const zoom = ROADMAP_ZOOMS.find(({ id }) => id === value);
    if (zoom) this.zoom.set(zoom.id);
  }

  protected scrollToToday(behavior: ScrollBehavior = 'instant') {
    const room = this.scrollerSize().width - this.nameColumnSize().width;

    this.scroller()?.nativeElement.scrollTo({
      left: this.layout().todayX - room / 3,
      behavior,
    });
  }

  protected describe({ project, start, end }: RoadmapBar) {
    return [
      project.name,
      start === end ? shortDate(start) : shortDateRange(start, end),
      project.progress && `${project.progress.donePercentage}% done`,
      project.latestUpdate &&
        projectHealthMeta[project.latestUpdate.health].label,
    ]
      .filter(Boolean)
      .join(', ');
  }
}
