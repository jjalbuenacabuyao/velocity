import { StatusType } from '@_shared/types';
import {
  makeIssue,
  makePriorityLevel,
  makeProject,
  makeSprint,
  makeStatus,
  makeTag,
  makeUser,
} from '@testing/fixtures';
import { freezeClock } from '@testing/time';
import {
  buildIssueGroups,
  getGroupOptions,
  getGroupOptionsFromCounts,
  getIssueGroupKeys,
  groupIssues,
  groupingFieldUpdates,
  groupingToFilterField,
  IssueGroupingRefs,
} from '../issue-grouping';

const NOW = '2026-07-15T12:00:00.000Z';

// Deliberately declared out of display order: `getStatusOptions` must sort by
// statusType first, then by lexicographic `order`.
const done = makeStatus({
  id: 's-done',
  name: 'Done',
  statusType: StatusType.Done,
  order: 'a',
});
const todo = makeStatus({
  id: 's-todo',
  name: 'Todo',
  statusType: StatusType.Backlog,
  order: 'm',
});
const backlog = makeStatus({
  id: 's-backlog',
  name: 'Backlog',
  statusType: StatusType.Backlog,
  order: 'd',
});

const high = makePriorityLevel({ id: 'p-high', name: 'High', order: 'a' });
const low = makePriorityLevel({ id: 'p-low', name: 'Low', order: 'z' });

const ada = makeUser({ id: 'u-ada', firstName: 'Ada', lastName: 'Lovelace' });
const nameless = makeUser({
  id: 'u-nameless',
  firstName: '',
  lastName: '',
  email: 'nameless@example.com',
});

const apollo = makeProject({ id: 'pr-apollo', name: 'Apollo' });
const sprintOne = makeSprint({ id: 'sp-1', title: 'Sprint 1' });
const bug = makeTag({ id: 't-bug', name: 'bug' });

const refs: IssueGroupingRefs = {
  statuses: [done, todo, backlog],
  priorityLevels: [high, low],
  members: [ada, nameless],
  projects: [apollo],
  sprints: [sprintOne],
  tags: [bug],
};

beforeEach(() => freezeClock(NOW));

describe('getIssueGroupKeys', () => {
  it('keys by the raw id for status', () => {
    expect(
      getIssueGroupKeys(makeIssue({ statusId: 's-todo' }), 'status'),
    ).toEqual(['s-todo']);
  });

  it('keys nullable fields onto a namespaced none sentinel', () => {
    const bare = makeIssue({
      priorityLevelId: null,
      assigneeId: null,
      projectId: null,
      sprintId: null,
    });

    expect(getIssueGroupKeys(bare, 'priority')).toEqual(['priority:none']);
    expect(getIssueGroupKeys(bare, 'assignee')).toEqual(['assignee:none']);
    expect(getIssueGroupKeys(bare, 'project')).toEqual(['project:none']);
    expect(getIssueGroupKeys(bare, 'sprint')).toEqual(['sprint:none']);
  });

  it('returns one key per tag, so a tagged issue lands in several groups', () => {
    expect(
      getIssueGroupKeys(makeIssue({ tagIds: ['t-bug', 't-ux'] }), 'tag'),
    ).toEqual(['tag:t-bug', 'tag:t-ux']);
    expect(getIssueGroupKeys(makeIssue({ tagIds: [] }), 'tag')).toEqual([
      'tag:none',
    ]);
  });

  it('keys date groupings through the date buckets', () => {
    expect(
      getIssueGroupKeys(
        makeIssue({ dueDate: '2026-07-15T00:00:00Z' }),
        'dueDate',
      ),
    ).toEqual(['date:today']);
    expect(
      getIssueGroupKeys(
        makeIssue({ startDate: '2020-01-01T00:00:00Z' }),
        'startDate',
      ),
    ).toEqual(['date:overdue']);
    expect(getIssueGroupKeys(makeIssue({ dueDate: null }), 'dueDate')).toEqual([
      'date:none',
    ]);
  });

  it('collapses everything into one bucket when ungrouped', () => {
    expect(getIssueGroupKeys(makeIssue(), 'none')).toEqual(['all']);
  });
});

describe('getGroupOptions', () => {
  it('orders statuses by type then by order, and always lists them all', () => {
    const options = getGroupOptions([], 'status', refs);

    expect(options.map((option) => option.id)).toEqual([
      's-backlog',
      's-todo',
      's-done',
    ]);
    expect(options[0].defaultStatusId).toBe('s-backlog');
  });

  it('adds a "no value" option only when some issue lacks the field', () => {
    const withPriority = [makeIssue({ priorityLevelId: 'p-high' })];
    const withoutPriority = [makeIssue({ priorityLevelId: null })];

    expect(
      getGroupOptions(withPriority, 'priority', refs).map((o) => o.id),
    ).toEqual(['p-high', 'p-low']);
    expect(
      getGroupOptions(withoutPriority, 'priority', refs).map((o) => o.id),
    ).toEqual(['p-high', 'p-low', 'priority:none']);
  });

  it('lists only assignees that actually appear on an issue', () => {
    const options = getGroupOptions(
      [makeIssue({ assigneeId: 'u-ada' })],
      'assignee',
      refs,
    );

    expect(options.map((option) => option.id)).toEqual(['u-ada']);
    expect(options[0].label).toBe('Ada Lovelace');
  });

  it('falls back to the email when a member has no name', () => {
    const options = getGroupOptions(
      [makeIssue({ assigneeId: 'u-nameless' })],
      'assignee',
      refs,
    );

    expect(options[0].label).toBe('nameless@example.com');
  });

  it('lists only tags in use, namespaced to avoid colliding with other ids', () => {
    const options = getGroupOptions(
      [makeIssue({ tagIds: ['t-bug'] })],
      'tag',
      refs,
    );

    expect(options.map((option) => option.id)).toEqual(['tag:t-bug']);
  });

  it('returns the fixed bucket list for date groupings', () => {
    expect(getGroupOptions([], 'dueDate', refs).map((o) => o.id)).toEqual([
      'date:overdue',
      'date:today',
      'date:week',
      'date:later',
      'date:none',
    ]);
  });

  it('returns nothing when ungrouped', () => {
    expect(getGroupOptions([makeIssue()], 'none', refs)).toEqual([]);
  });
});

describe('groupIssues', () => {
  it('drops empty groups by default and keeps them when asked', () => {
    const issues = [makeIssue({ statusId: 's-todo' })];

    expect(groupIssues(issues, 'status', refs).map((g) => g.id)).toEqual([
      's-todo',
    ]);
    expect(groupIssues(issues, 'status', refs, true).map((g) => g.id)).toEqual([
      's-backlog',
      's-todo',
      's-done',
    ]);
  });

  it('places an issue into every one of its tag groups', () => {
    const multi = makeIssue({ tagIds: ['t-bug', 't-other'] });
    const groups = groupIssues([multi], 'tag', refs);

    // 'tag:t-other' has no Tag ref, so it is not offered as an option — the
    // issue still shows up under the tag that does exist.
    expect(groups.map((group) => group.id)).toEqual(['tag:t-bug']);
    expect(groups[0].issues).toEqual([multi]);
  });

  it('carries the grouping and its default field id onto each node', () => {
    const groups = groupIssues(
      [makeIssue({ statusId: 's-todo' })],
      'status',
      refs,
    );

    expect(groups[0].grouping).toBe('status');
    expect(groups[0].defaultStatusId).toBe('s-todo');
    expect(groups[0].children).toEqual([]);
  });

  it('preserves the order issues arrived in', () => {
    const first = makeIssue({ id: 'i1', statusId: 's-todo' });
    const second = makeIssue({ id: 'i2', statusId: 's-todo' });

    expect(groupIssues([first, second], 'status', refs)[0].issues).toEqual([
      first,
      second,
    ]);
  });
});

describe('buildIssueGroups', () => {
  it('returns nothing when the primary grouping is none', () => {
    expect(buildIssueGroups([makeIssue()], 'none', 'status', refs)).toEqual([]);
  });

  it('leaves children empty when there is no sub-grouping', () => {
    const groups = buildIssueGroups(
      [makeIssue({ statusId: 's-todo' })],
      'status',
      'none',
      refs,
    );

    expect(groups[0].children).toEqual([]);
  });

  it('ignores a sub-grouping identical to the grouping', () => {
    const groups = buildIssueGroups(
      [makeIssue({ statusId: 's-todo' })],
      'status',
      'status',
      refs,
    );

    expect(groups[0].children).toEqual([]);
  });

  it('nests sub-groups scoped to their parent group', () => {
    const groups = buildIssueGroups(
      [
        makeIssue({ id: 'i1', statusId: 's-todo', priorityLevelId: 'p-high' }),
        makeIssue({ id: 'i2', statusId: 's-todo', priorityLevelId: 'p-low' }),
        makeIssue({ id: 'i3', statusId: 's-done', priorityLevelId: 'p-high' }),
      ],
      'status',
      'priority',
      refs,
    );

    expect(groups.map((group) => group.id)).toEqual(['s-todo', 's-done']);
    expect(groups[0].children.map((child) => child.id)).toEqual([
      'p-high',
      'p-low',
    ]);
    expect(groups[1].children.map((child) => child.id)).toEqual(['p-high']);
  });
});

describe('groupingFieldUpdates', () => {
  const node = {
    defaultStatusId: 's-todo',
    defaultPriorityLevelId: 'p-high',
    defaultAssigneeId: 'u-ada',
    defaultProjectId: 'pr-apollo',
    defaultSprintId: 'sp-1',
  };

  it('maps each grouping onto the field a drop should write', () => {
    expect(groupingFieldUpdates('status', node)).toEqual({
      statusId: 's-todo',
    });
    expect(groupingFieldUpdates('priority', node)).toEqual({
      priorityLevelId: 'p-high',
    });
    expect(groupingFieldUpdates('assignee', node)).toEqual({
      assigneeId: 'u-ada',
    });
    expect(groupingFieldUpdates('project', node)).toEqual({
      projectId: 'pr-apollo',
    });
    expect(groupingFieldUpdates('sprint', node)).toEqual({ sprintId: 'sp-1' });
  });

  it('clears a nullable field when dropped into a "no value" group', () => {
    const empty = {
      defaultStatusId: null,
      defaultPriorityLevelId: null,
      defaultAssigneeId: null,
      defaultProjectId: null,
      defaultSprintId: null,
    };

    expect(groupingFieldUpdates('priority', empty)).toEqual({
      priorityLevelId: null,
    });
    expect(groupingFieldUpdates('assignee', empty)).toEqual({
      assigneeId: null,
    });
  });

  it('never clears status, which is not nullable on an issue', () => {
    expect(
      groupingFieldUpdates('status', { ...node, defaultStatusId: null }),
    ).toEqual({});
  });

  it('produces no update for groupings that are not a writable field', () => {
    expect(groupingFieldUpdates('tag', node)).toEqual({});
    expect(groupingFieldUpdates('dueDate', node)).toEqual({});
    expect(groupingFieldUpdates('startDate', node)).toEqual({});
    expect(groupingFieldUpdates('none', node)).toEqual({});
  });
});

describe('groupingToFilterField', () => {
  it('passes a grouping through as the matching filter field', () => {
    expect(groupingToFilterField('status')).toBe('status');
    expect(groupingToFilterField('dueDate')).toBe('dueDate');
  });

  it('has no filter field for the ungrouped case', () => {
    expect(groupingToFilterField('none')).toBeNull();
  });
});

describe('getGroupOptionsFromCounts', () => {
  it('keys the "no value" bucket as plain none, unlike the in-memory path', () => {
    // The server summary reports the empty bucket as `none`, whereas
    // getIssueGroupKeys namespaces it (`priority:none`). Both spellings are
    // load-bearing; this pins the server-side one.
    const options = getGroupOptionsFromCounts('priority', refs, {
      'p-high': 2,
      none: 1,
    });

    expect(options.map((option) => option.id)).toEqual(['p-high', 'none']);
    expect(options.map((option) => option.count)).toEqual([2, 1]);
  });

  it('hides zero-count groups unless keepEmpty is set', () => {
    expect(
      getGroupOptionsFromCounts('status', refs, { 's-todo': 3 }).map(
        (o) => o.id,
      ),
    ).toEqual(['s-todo']);
    expect(
      getGroupOptionsFromCounts('status', refs, { 's-todo': 3 }, true).map(
        (o) => o.id,
      ),
    ).toEqual(['s-backlog', 's-todo', 's-done']);
  });

  it('defaults a missing count to zero', () => {
    const options = getGroupOptionsFromCounts('status', refs, {}, true);

    expect(options.every((option) => option.count === 0)).toBe(true);
  });

  it('sorts statuses the same way the in-memory path does', () => {
    expect(
      getGroupOptionsFromCounts('status', refs, {}, true).map((o) => o.id),
    ).toEqual(getGroupOptions([], 'status', refs).map((o) => o.id));
  });

  it('keys tags by their bare id, not the tag: namespace', () => {
    const options = getGroupOptionsFromCounts('tag', refs, { 't-bug': 4 });

    expect(options.map((option) => option.id)).toEqual(['t-bug']);
  });

  it('counts date buckets and drops the empty ones', () => {
    const options = getGroupOptionsFromCounts('dueDate', refs, {
      'date:today': 2,
    });

    expect(options).toEqual([
      expect.objectContaining({ id: 'date:today', label: 'Today', count: 2 }),
    ]);
  });

  it('returns nothing when ungrouped', () => {
    expect(getGroupOptionsFromCounts('none', refs, { anything: 1 })).toEqual(
      [],
    );
  });

  it('carries the default field id so a drop can be translated to an update', () => {
    const [option] = getGroupOptionsFromCounts('assignee', refs, {
      'u-ada': 1,
    });

    expect(option.defaultAssigneeId).toBe('u-ada');
    expect(groupingFieldUpdates('assignee', option)).toEqual({
      assigneeId: 'u-ada',
    });
  });
});
