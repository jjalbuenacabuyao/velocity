import { makeIssue, makeSprint, makeStatus, makeUser } from '@testing/fixtures';
import { IssueGroupingRefs } from '../issue-grouping';
import { buildSprintGroups, NO_SPRINT_GROUP_ID } from '../sprint-grouping';

const refs: IssueGroupingRefs = {
  statuses: [makeStatus({ id: 's-todo' })],
  priorityLevels: [],
  members: [makeUser({ id: 'u-ada' })],
};

describe('buildSprintGroups', () => {
  it('emits a group per sprint, in start-date order', () => {
    const second = makeSprint({
      id: 'sp-2',
      title: 'Second',
      startDate: '2026-02-01T00:00:00Z',
    });
    const first = makeSprint({
      id: 'sp-1',
      title: 'First',
      startDate: '2026-01-01T00:00:00Z',
    });

    const groups = buildSprintGroups([], [second, first], 'none', refs);

    expect(groups.map((group) => group.id)).toEqual(['sp-1', 'sp-2']);
    expect(groups[0].sprint).toBe(first);
    expect(groups[0].defaultSprintId).toBe('sp-1');
  });

  it('puts dated sprints ahead of undated ones', () => {
    const undated = makeSprint({ id: 'sp-undated', startDate: null });
    const dated = makeSprint({
      id: 'sp-dated',
      startDate: '2026-01-01T00:00:00Z',
    });

    expect(
      buildSprintGroups([], [undated, dated], 'none', refs).map((g) => g.id),
    ).toEqual(['sp-dated', 'sp-undated']);
  });

  it('falls back to creation time for sprints that tie', () => {
    const later = makeSprint({
      id: 'sp-later',
      startDate: '2026-01-01T00:00:00Z',
      createdAt: '2026-01-05T00:00:00Z',
    });
    const earlier = makeSprint({
      id: 'sp-earlier',
      startDate: '2026-01-01T00:00:00Z',
      createdAt: '2026-01-02T00:00:00Z',
    });

    expect(
      buildSprintGroups([], [later, earlier], 'none', refs).map((g) => g.id),
    ).toEqual(['sp-earlier', 'sp-later']);
  });

  it('keeps sprint groups even when they hold no issues', () => {
    const groups = buildSprintGroups(
      [],
      [makeSprint({ id: 'sp-1' })],
      'none',
      refs,
    );

    expect(groups).toHaveLength(1);
    expect(groups[0].issues).toEqual([]);
  });

  it('adds the "no sprint" bucket only when something falls into it', () => {
    const sprint = makeSprint({ id: 'sp-1' });
    const assigned = makeIssue({ id: 'i1', sprintId: 'sp-1' });
    const unassigned = makeIssue({ id: 'i2', sprintId: null });

    expect(
      buildSprintGroups([assigned], [sprint], 'none', refs).map((g) => g.id),
    ).toEqual(['sp-1']);

    const groups = buildSprintGroups(
      [assigned, unassigned],
      [sprint],
      'none',
      refs,
    );
    expect(groups.map((group) => group.id)).toEqual([
      'sp-1',
      NO_SPRINT_GROUP_ID,
    ]);
    expect(groups[1].label).toBe('No sprint');
    expect(groups[1].sprint).toBeNull();
    expect(groups[1].defaultSprintId).toBeNull();
  });

  it('treats an issue pointing at an unknown sprint as unassigned', () => {
    const orphan = makeIssue({ id: 'orphan', sprintId: 'sp-deleted' });

    const groups = buildSprintGroups(
      [orphan],
      [makeSprint({ id: 'sp-1' })],
      'none',
      refs,
    );

    expect(groups.map((group) => group.id)).toEqual([
      'sp-1',
      NO_SPRINT_GROUP_ID,
    ]);
    expect(groups[1].issues).toEqual([orphan]);
  });

  it('filters groups by a case-insensitive title search', () => {
    const alpha = makeSprint({ id: 'sp-alpha', title: 'Alpha release' });
    const beta = makeSprint({ id: 'sp-beta', title: 'Beta release' });

    expect(
      buildSprintGroups([], [alpha, beta], 'none', refs, '  ALPHA ').map(
        (g) => g.id,
      ),
    ).toEqual(['sp-alpha']);
    expect(
      buildSprintGroups([], [alpha, beta], 'none', refs, 'release').map(
        (g) => g.id,
      ),
    ).toEqual(['sp-alpha', 'sp-beta']);
    expect(buildSprintGroups([], [alpha], 'none', refs, 'zzz')).toEqual([]);
  });

  it('ignores a blank search term', () => {
    const sprint = makeSprint({ id: 'sp-1', title: 'Alpha' });

    expect(buildSprintGroups([], [sprint], 'none', refs, '   ')).toHaveLength(
      1,
    );
  });

  it('leaves children empty when there is no sub-grouping', () => {
    const groups = buildSprintGroups(
      [makeIssue({ sprintId: 'sp-1' })],
      [makeSprint({ id: 'sp-1' })],
      'none',
      refs,
    );

    expect(groups[0].children).toEqual([]);
  });

  it('nests sub-groups scoped to each sprint', () => {
    const groups = buildSprintGroups(
      [
        makeIssue({ id: 'i1', sprintId: 'sp-1', statusId: 's-todo' }),
        makeIssue({ id: 'i2', sprintId: null, statusId: 's-todo' }),
      ],
      [makeSprint({ id: 'sp-1' })],
      'status',
      refs,
    );

    expect(groups[0].children.map((child) => child.id)).toEqual(['s-todo']);
    expect(groups[0].children[0].issues.map((issue) => issue.id)).toEqual([
      'i1',
    ]);
    expect(groups[1].children[0].issues.map((issue) => issue.id)).toEqual([
      'i2',
    ]);
  });
});
