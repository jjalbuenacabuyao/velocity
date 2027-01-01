import { DateTime } from 'luxon';
import { ProjectMilestone, RoadmapProject } from '@_shared/types';

export type RoadmapZoom = 'week' | 'month' | 'quarter';

export const ROADMAP_ZOOMS: {
  id: RoadmapZoom;
  label: string;
  pxPerDay: number;
}[] = [
  { id: 'week', label: 'Weeks', pxPerDay: 12 },
  { id: 'month', label: 'Months', pxPerDay: 4 },
  { id: 'quarter', label: 'Quarters', pxPerDay: 1.5 },
];

export type RoadmapBar = {
  project: RoadmapProject;
  x: number;
  width: number;
  start: string;
  end: string;
  milestones: { milestone: ProjectMilestone; x: number }[];
};

export type RoadmapGroup = {
  /** Null for the projects of teams the user can't see. */
  team: { id: string; name: string } | null;
  bars: RoadmapBar[];
};

export type RoadmapLayout = {
  groups: RoadmapGroup[];
  /** The projects that nothing places in time. */
  undated: RoadmapProject[];
  ticks: { x: number; label: string }[];
  width: number;
  todayX: number;
};

const MIN_BAR_WIDTH = 8;

// A date a project lacks is taken from its milestones, or from the one it has.
function spanOf(project: RoadmapProject) {
  const dates = [
    project.startDate,
    project.dueDate,
    ...project.milestones.map((milestone) => milestone.dueDate),
  ]
    .filter((date) => date !== null)
    .sort();
  if (dates.length === 0) return null;

  return {
    start: project.startDate ?? dates[0],
    end: project.dueDate ?? dates[dates.length - 1],
    first: dates[0],
    last: dates[dates.length - 1],
  };
}

/** Places the projects on a timeline that is at least `minWidth` wide. */
export function layOutRoadmap(
  projects: RoadmapProject[],
  zoom: RoadmapZoom,
  today: DateTime,
  minWidth: number,
): RoadmapLayout {
  const { pxPerDay } = ROADMAP_ZOOMS.find(({ id }) => id === zoom)!;
  const placed = projects.flatMap((project) => {
    const span = spanOf(project);
    return span ? [{ project, span }] : [];
  });

  const todayDate = today.toISODate()!;
  const dates = [
    todayDate,
    ...placed.flatMap(({ span }) => [span.first, span.last]),
  ].sort();

  const from = DateTime.fromISO(dates[0])
    .minus({ [`${zoom}s`]: 1 })
    .startOf(zoom);
  const daysFrom = (date: DateTime) =>
    Math.round(date.startOf('day').diff(from, 'days').days);
  const xOf = (date: string) => daysFrom(DateTime.fromISO(date)) * pxPerDay;

  const last = DateTime.fromISO(dates[dates.length - 1]).plus({
    [`${zoom}s`]: 1,
  });
  const filled = from.plus({ days: Math.ceil(minWidth / pxPerDay) });
  const until = DateTime.max(last, filled);
  const width = daysFrom(until) * pxPerDay;

  const ticks: RoadmapLayout['ticks'] = [];
  for (let at = from; at < until; at = at.plus({ [`${zoom}s`]: 1 })) {
    ticks.push({
      x: daysFrom(at) * pxPerDay,
      label: tickLabel(at, zoom, ticks.length === 0),
    });
  }

  const groups = new Map<string, RoadmapGroup>();
  for (const { project, span } of placed) {
    const key = project.team?.id ?? '';
    const group = groups.get(key) ?? {
      team: project.team
        ? { id: project.team.id, name: project.team.name }
        : null,
      bars: [],
    };
    groups.set(key, group);

    const x = xOf(span.start);
    group.bars.push({
      project,
      x,
      // The last day counts in full.
      width: Math.max(MIN_BAR_WIDTH, xOf(span.end) + pxPerDay - x),
      start: span.start,
      end: span.end,
      milestones: project.milestones.flatMap((milestone) =>
        milestone.dueDate
          ? [{ milestone, x: xOf(milestone.dueDate) + pxPerDay / 2 }]
          : [],
      ),
    });
  }
  for (const { bars } of groups.values()) {
    bars.sort(
      (a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end),
    );
  }

  return {
    groups: [...groups.values()].sort(
      (a, b) =>
        Number(a.team === null) - Number(b.team === null) ||
        (a.team?.name ?? '').localeCompare(b.team?.name ?? ''),
    ),
    undated: projects.filter((project) => spanOf(project) === null),
    ticks,
    width,
    todayX: xOf(todayDate) + pxPerDay / 2,
  };
}

// A year is only written where it starts.
function tickLabel(at: DateTime, zoom: RoadmapZoom, isFirst: boolean): string {
  switch (zoom) {
    case 'week':
      return at.toFormat(
        isFirst || at.minus({ weeks: 1 }).year !== at.year
          ? 'MMM d, yyyy'
          : 'MMM d',
      );
    case 'month':
      return at.toFormat(isFirst || at.month === 1 ? 'MMM yyyy' : 'MMM');
    case 'quarter':
      return at.toFormat("'Q'q yyyy");
  }
}
