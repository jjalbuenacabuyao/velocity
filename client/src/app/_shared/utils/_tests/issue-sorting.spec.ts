import { StatusType } from '@_shared/types';
import {
  makeIssue,
  makePriorityLevel,
  makeStatus,
  makeUser,
} from '@testing/fixtures';
import { IssueSortRefs, sortIssues } from '../issue-sorting';

const backlog = makeStatus({
  id: 's-backlog',
  statusType: StatusType.Backlog,
  order: 'm',
});
const done = makeStatus({
  id: 's-done',
  statusType: StatusType.Done,
  order: 'a',
});

const high = makePriorityLevel({ id: 'p-high', order: 'a' });
const low = makePriorityLevel({ id: 'p-low', order: 'z' });

const ada = makeUser({ id: 'u-ada', firstName: 'Ada', lastName: 'Lovelace' });
const zoe = makeUser({ id: 'u-zoe', firstName: 'Zoe', lastName: 'Zimmer' });

const refs: IssueSortRefs = {
  statuses: [backlog, done],
  priorityLevels: [high, low],
  members: [ada, zoe],
};

const ids = (issues: { id: string }[]) => issues.map((issue) => issue.id);

describe('sortIssues', () => {
  it('sorts manually by lexicographic order key', () => {
    const a = makeIssue({ id: 'a', order: 'a' });
    const m = makeIssue({ id: 'm', order: 'm' });
    const z = makeIssue({ id: 'z', order: 'z' });

    expect(ids(sortIssues([z, a, m], 'manual', 'asc', refs))).toEqual([
      'a',
      'm',
      'z',
    ]);
    expect(ids(sortIssues([z, a, m], 'manual', 'desc', refs))).toEqual([
      'z',
      'm',
      'a',
    ]);
  });

  it('does not mutate the input array', () => {
    const issues = [
      makeIssue({ id: 'z', order: 'z' }),
      makeIssue({ id: 'a', order: 'a' }),
    ];
    sortIssues(issues, 'manual', 'asc', refs);

    expect(ids(issues)).toEqual(['z', 'a']);
  });

  it('sorts by created and updated timestamps', () => {
    const older = makeIssue({
      id: 'older',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-06-01T00:00:00Z',
    });
    const newer = makeIssue({
      id: 'newer',
      createdAt: '2026-02-01T00:00:00Z',
      updatedAt: '2026-05-01T00:00:00Z',
    });

    expect(ids(sortIssues([newer, older], 'created', 'asc', refs))).toEqual([
      'older',
      'newer',
    ]);
    expect(ids(sortIssues([older, newer], 'updated', 'asc', refs))).toEqual([
      'newer',
      'older',
    ]);
  });

  it('sorts titles case-insensitively', () => {
    const apple = makeIssue({ id: 'apple', title: 'apple' });
    const Banana = makeIssue({ id: 'Banana', title: 'Banana' });

    expect(ids(sortIssues([Banana, apple], 'title', 'asc', refs))).toEqual([
      'apple',
      'Banana',
    ]);
  });

  it('sorts statuses by type before order', () => {
    const inBacklog = makeIssue({ id: 'backlog', statusId: 's-backlog' });
    const isDone = makeIssue({ id: 'done', statusId: 's-done' });

    expect(ids(sortIssues([isDone, inBacklog], 'status', 'asc', refs))).toEqual(
      ['backlog', 'done'],
    );
  });

  it('sorts priorities by their configured order', () => {
    const highIssue = makeIssue({ id: 'high', priorityLevelId: 'p-high' });
    const lowIssue = makeIssue({ id: 'low', priorityLevelId: 'p-low' });

    expect(
      ids(sortIssues([lowIssue, highIssue], 'priority', 'asc', refs)),
    ).toEqual(['high', 'low']);
  });

  it('sorts assignees by display name', () => {
    const byAda = makeIssue({ id: 'ada', assigneeId: 'u-ada' });
    const byZoe = makeIssue({ id: 'zoe', assigneeId: 'u-zoe' });

    expect(ids(sortIssues([byZoe, byAda], 'assignee', 'asc', refs))).toEqual([
      'ada',
      'zoe',
    ]);
  });

  it('sorts dates and story points numerically', () => {
    const early = makeIssue({ id: 'early', dueDate: '2026-01-01T00:00:00Z' });
    const late = makeIssue({ id: 'late', dueDate: '2026-12-01T00:00:00Z' });
    const small = makeIssue({ id: 'small', storyPoints: 1 });
    const large = makeIssue({ id: 'large', storyPoints: 13 });

    expect(ids(sortIssues([late, early], 'dueDate', 'asc', refs))).toEqual([
      'early',
      'late',
    ]);
    expect(ids(sortIssues([large, small], 'storyPoints', 'asc', refs))).toEqual(
      ['small', 'large'],
    );
  });

  it('always sinks empty values to the bottom, in both directions', () => {
    const withValue = makeIssue({ id: 'has', priorityLevelId: 'p-high' });
    const withoutValue = makeIssue({ id: 'none', priorityLevelId: null });

    expect(
      ids(sortIssues([withoutValue, withValue], 'priority', 'asc', refs)),
    ).toEqual(['has', 'none']);
    // Descending flips the populated entries but keeps the blanks last, so an
    // unset field never floats to the top of the list.
    expect(
      ids(sortIssues([withValue, withoutValue], 'priority', 'desc', refs)),
    ).toEqual(['has', 'none']);
  });

  it('treats an id with no matching ref as empty', () => {
    const dangling = makeIssue({
      id: 'dangling',
      priorityLevelId: 'p-deleted',
    });
    const known = makeIssue({ id: 'known', priorityLevelId: 'p-low' });

    expect(ids(sortIssues([dangling, known], 'priority', 'asc', refs))).toEqual(
      ['known', 'dangling'],
    );
  });

  it('breaks ties on the manual order key', () => {
    const first = makeIssue({ id: 'first', title: 'Same', order: 'a' });
    const second = makeIssue({ id: 'second', title: 'Same', order: 'z' });

    expect(ids(sortIssues([second, first], 'title', 'asc', refs))).toEqual([
      'first',
      'second',
    ]);
    // The tie-break is not inverted by direction — it is a stable secondary key.
    expect(ids(sortIssues([second, first], 'title', 'desc', refs))).toEqual([
      'first',
      'second',
    ]);
  });

  it('reverses non-manual fields when descending', () => {
    const early = makeIssue({ id: 'early', dueDate: '2026-01-01T00:00:00Z' });
    const late = makeIssue({ id: 'late', dueDate: '2026-12-01T00:00:00Z' });

    expect(ids(sortIssues([early, late], 'dueDate', 'desc', refs))).toEqual([
      'late',
      'early',
    ]);
  });
});
