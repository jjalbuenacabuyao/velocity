import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { IssueRepo } from '@core/api/issue-repo';
import {
  IssueListQueryParams,
  IssueQuery,
  IssueSummaryQueryParams,
} from '@core/queries/issue-query';
import { STALE_TIME } from '@core/config';
import { makeIssue } from '@testing/fixtures';
import { callInfiniteQueryFn, callQueryFn } from '@testing/query';

function listParams(
  overrides: Partial<IssueListQueryParams> = {},
): IssueListQueryParams {
  return {
    filters: [],
    search: '',
    sortField: 'created',
    sortDirection: 'asc',
    viewMode: 'list',
    subGrouping: 'none',
    ...overrides,
  };
}

function summaryParams(
  overrides: Partial<IssueSummaryQueryParams> = {},
): IssueSummaryQueryParams {
  return { filters: [], search: '', groupBy: 'status', ...overrides };
}

/** The serialized wire params a page key carries at index 4. */
function wireParams(key: readonly unknown[]) {
  return key[4] as Record<string, string>;
}

describe('IssueQuery', () => {
  const repo = {
    getIssueById: vi.fn(),
    getTeamIssues: vi.fn(),
    getProjectIssues: vi.fn(),
    getSubIssues: vi.fn(),
    getBlockedByIssues: vi.fn(),
    getBlockingIssues: vi.fn(),
    searchWorkspaceIssues: vi.fn(),
    getTeamIssuesPage: vi.fn(),
    getTeamIssuesSummary: vi.fn(),
    getProjectIssuesPage: vi.fn(),
    getProjectIssuesSummary: vi.fn(),
    getMyIssuesPage: vi.fn(),
    getMyIssuesSummary: vi.fn(),
  };
  let query: IssueQuery;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: IssueRepo, useValue: repo }],
    });
    query = TestBed.inject(IssueQuery);
  });

  describe('simple keys', () => {
    it('namespaces every issue key under "issue"', () => {
      for (const key of [
        query.keys.issue('i1'),
        query.keys.teamIssues('t1'),
        query.keys.projectIssues('p1'),
        query.keys.subIssues('i1'),
        query.keys.blockedBy('i1'),
        query.keys.blocking('i1'),
        query.keys.searchIssues('w1', 'term'),
      ]) {
        expect(key[0]).toBe('issue');
      }
    });

    it('keeps the three relation lists of one issue distinct', () => {
      expect(query.keys.subIssues('i1')).not.toEqual(
        query.keys.blockedBy('i1'),
      );
      expect(query.keys.blockedBy('i1')).not.toEqual(query.keys.blocking('i1'));
      expect(query.keys.blocking('i1')).not.toEqual(query.keys.issue('i1'));
    });

    it('includes the search term, so each term caches separately', () => {
      expect(query.keys.searchIssues('w1', 'abc')).toEqual([
        'issue',
        'search',
        'w1',
        'abc',
      ]);
      expect(query.keys.searchIssues('w1', 'abc')).not.toEqual(
        query.keys.searchIssues('w1', 'abd'),
      );
    });
  });

  describe('simple operations', () => {
    it('wires each one to its key builder and the shared stale time', () => {
      expect(query.getIssueById('w1', 'i1').queryKey).toEqual(
        query.keys.issue('i1'),
      );
      expect(query.getIssueById('w1', 'i1').staleTime).toBe(STALE_TIME);
      expect(query.getTeamIssues('w1', 't1').queryKey).toEqual(
        query.keys.teamIssues('t1'),
      );
      expect(query.getProjectIssues('w1', 'p1').queryKey).toEqual(
        query.keys.projectIssues('p1'),
      );
      expect(query.getSubIssues('w1', 'i1').queryKey).toEqual(
        query.keys.subIssues('i1'),
      );
    });

    it('does not retry a 404 for a single issue', () => {
      const retry = query.getIssueById('w1', 'i1').retry as (
        failureCount: number,
        error: Error,
      ) => boolean;

      expect(retry(0, new HttpErrorResponse({ status: 404 }))).toBe(false);
      expect(retry(0, new HttpErrorResponse({ status: 502 }))).toBe(true);
    });

    it('delegates each one to its own repo method', async () => {
      Object.values(repo).forEach((fn) => fn.mockResolvedValue([]));
      repo.getIssueById.mockResolvedValue(makeIssue());

      await callQueryFn(query.getIssueById('w1', 'i1'));
      expect(repo.getIssueById).toHaveBeenCalledWith('w1', 'i1');

      await callQueryFn(query.getTeamIssues('w1', 't1'));
      expect(repo.getTeamIssues).toHaveBeenCalledWith('w1', 't1');

      await callQueryFn(query.getProjectIssues('w1', 'p1'));
      expect(repo.getProjectIssues).toHaveBeenCalledWith('w1', 'p1');

      await callQueryFn(query.getSubIssues('w1', 'i1'));
      expect(repo.getSubIssues).toHaveBeenCalledWith('w1', 'i1');

      await callQueryFn(query.getBlockedByIssues('w1', 'i1'));
      expect(repo.getBlockedByIssues).toHaveBeenCalledWith('w1', 'i1');

      await callQueryFn(query.getBlockingIssues('w1', 'i1'));
      expect(repo.getBlockingIssues).toHaveBeenCalledWith('w1', 'i1');
    });

    it('passes the abort signal through on search', async () => {
      // Search fires on every keystroke, so superseded requests must cancel.
      repo.searchWorkspaceIssues.mockResolvedValue([]);

      await callQueryFn(query.searchWorkspaceIssues('w1', 'term'));

      expect(repo.searchWorkspaceIssues).toHaveBeenCalledWith(
        'w1',
        'term',
        expect.any(AbortSignal),
      );
    });
  });

  describe('paginated page keys', () => {
    it('serializes the sort, direction and default limit into the key', () => {
      expect(wireParams(query.keys.teamIssuesPage('t1', listParams()))).toEqual(
        {
          sort: 'created',
          dir: 'asc',
          limit: '50',
        },
      );
    });

    it('honours an explicit limit', () => {
      expect(
        wireParams(query.keys.teamIssuesPage('t1', listParams({ limit: 25 })))[
          'limit'
        ],
      ).toBe('25');
    });

    it('never bakes the cursor into the key', () => {
      // Pages of one feed must share a key, otherwise every page would start a
      // fresh infinite query.
      expect(
        'cursor' in wireParams(query.keys.teamIssuesPage('t1', listParams())),
      ).toBe(false);
    });

    it('includes active filters and the trimmed search term', () => {
      const params = listParams({
        filters: [{ field: 'status', operator: 'is', values: ['s1'] }],
        search: '  bug  ',
      });

      expect(wireParams(query.keys.teamIssuesPage('t1', params))).toMatchObject(
        {
          status: 'in:s1',
          search: 'bug',
        },
      );
    });

    it('folds the group bucket in as an extra filter', () => {
      const params = listParams({
        filters: [{ field: 'status', operator: 'isNot', values: ['s9'] }],
        groupField: 'status',
        groupValue: 's1',
      });

      expect(
        wireParams(query.keys.teamIssuesPage('t1', params))['status'],
      ).toBe('in:s1');
    });

    it('treats an empty group value as a real bucket, not as absent', () => {
      const params = listParams({ groupField: 'assignee', groupValue: '' });

      expect(
        wireParams(query.keys.teamIssuesPage('t1', params))['assignee'],
      ).toBe('in:');
    });

    it('adds the scheduled flag only for the gantt', () => {
      expect(
        'scheduled' in
          wireParams(query.keys.teamIssuesPage('t1', listParams())),
      ).toBe(false);
      expect(
        wireParams(
          query.keys.teamIssuesPage('t1', listParams({ scheduled: true })),
        )['scheduled'],
      ).toBe('true');
    });

    it('discriminates by view mode and sub-grouping', () => {
      const base = query.keys.teamIssuesPage('t1', listParams());

      expect(base[5]).toBe('list');
      expect(base[6]).toBe('none');
      expect(base).not.toEqual(
        query.keys.teamIssuesPage('t1', listParams({ viewMode: 'kanban' })),
      );
      expect(base).not.toEqual(
        query.keys.teamIssuesPage(
          't1',
          listParams({ subGrouping: 'assignee' }),
        ),
      );
    });

    it('defaults the cache session to "shared" and honours an explicit one', () => {
      // The session keeps a freshly created view from adopting the accumulated
      // pages of an older instance before zero-time GC has run.
      expect(query.keys.teamIssuesPage('t1', listParams())[7]).toBe('shared');
      expect(
        query.keys.teamIssuesPage('t1', listParams({ cacheSession: 'v2' }))[7],
      ).toBe('v2');
      expect(query.keys.teamIssuesPage('t1', listParams())).not.toEqual(
        query.keys.teamIssuesPage('t1', listParams({ cacheSession: 'v2' })),
      );
    });

    it('is stable for equal params and distinct per surface', () => {
      expect(query.keys.teamIssuesPage('t1', listParams())).toEqual(
        query.keys.teamIssuesPage('t1', listParams()),
      );
      expect(query.keys.teamIssuesPage('t1', listParams())).not.toEqual(
        query.keys.teamIssuesPage('t2', listParams()),
      );
      expect(query.keys.teamIssuesPage('t1', listParams())[1]).toBe('team');
      expect(query.keys.projectIssuesPage('p1', listParams())[1]).toBe(
        'project',
      );
      expect(query.keys.myIssuesPage('w1', listParams())[1]).toBe('me');
    });
  });

  describe('summary keys', () => {
    it('carries the raw params, including the grouping field', () => {
      expect(query.keys.teamIssuesSummary('t1', summaryParams())).toEqual([
        'issue',
        'team',
        't1',
        'summary',
        summaryParams(),
      ]);
    });

    it('separates a summary from the page feed of the same surface', () => {
      expect(query.keys.teamIssuesSummary('t1', summaryParams())[3]).toBe(
        'summary',
      );
      expect(query.keys.teamIssuesPage('t1', listParams())[3]).toBe('list');
    });

    it('changes when the grouping field changes', () => {
      expect(query.keys.teamIssuesSummary('t1', summaryParams())).not.toEqual(
        query.keys.teamIssuesSummary(
          't1',
          summaryParams({ groupBy: 'assignee' }),
        ),
      );
    });
  });

  describe('infinite page options', () => {
    const page = { items: [makeIssue()], nextCursor: 'cursor-2' };

    beforeEach(() => {
      repo.getTeamIssuesPage.mockResolvedValue(page);
      repo.getProjectIssuesPage.mockResolvedValue(page);
      repo.getMyIssuesPage.mockResolvedValue(page);
    });

    it('starts with a null cursor and disables caching between instances', () => {
      const options = query.teamIssuesPage('w1', 't1', listParams());

      expect(options.initialPageParam).toBeNull();
      expect(options.gcTime).toBe(0);
      expect(options.staleTime).toBe(STALE_TIME);
    });

    it('advances on the server cursor and stops when it is null', () => {
      const getNextPageParam = query.teamIssuesPage('w1', 't1', listParams())
        .getNextPageParam as (page: {
        nextCursor: string | null;
      }) => string | null;

      expect(getNextPageParam({ nextCursor: 'cursor-2' })).toBe('cursor-2');
      expect(getNextPageParam({ nextCursor: null })).toBeNull();
    });

    it('sends the page cursor and an abort signal to the repo', async () => {
      await callInfiniteQueryFn(
        query.teamIssuesPage('w1', 't1', listParams()),
        'cursor-2',
      );

      expect(repo.getTeamIssuesPage).toHaveBeenCalledWith(
        'w1',
        't1',
        expect.objectContaining({ cursor: 'cursor-2', limit: '50' }),
        expect.any(AbortSignal),
      );
    });

    it('omits the cursor entirely on the first page', async () => {
      await callInfiniteQueryFn(
        query.teamIssuesPage('w1', 't1', listParams()),
        null,
      );

      const sent = repo.getTeamIssuesPage.mock.calls[0][2];
      expect('cursor' in sent).toBe(false);
    });

    it('scopes the project feed by project', async () => {
      await callInfiniteQueryFn(
        query.projectIssuesPage('w1', 'p1', listParams()),
        null,
      );

      expect(repo.getProjectIssuesPage).toHaveBeenCalledWith(
        'w1',
        'p1',
        expect.objectContaining({ limit: '50' }),
      );
    });

    it('scopes the personal feed by workspace', async () => {
      await callInfiniteQueryFn(query.myIssuesPage('w1', listParams()), null);

      expect(repo.getMyIssuesPage).toHaveBeenCalledWith(
        'w1',
        expect.objectContaining({ limit: '50' }),
        expect.any(AbortSignal),
      );
    });
  });

  describe('summary options', () => {
    beforeEach(() => {
      const summary = { groups: [], total: 0, storyPointsSum: 0 };
      repo.getTeamIssuesSummary.mockResolvedValue(summary);
      repo.getProjectIssuesSummary.mockResolvedValue(summary);
      repo.getMyIssuesSummary.mockResolvedValue(summary);
    });

    it('sends the grouping field and the active filters', async () => {
      await callQueryFn(
        query.teamIssuesSummary(
          'w1',
          't1',
          summaryParams({
            groupBy: 'assignee',
            filters: [{ field: 'status', operator: 'is', values: ['s1'] }],
          }),
        ),
      );

      expect(repo.getTeamIssuesSummary).toHaveBeenCalledWith(
        'w1',
        't1',
        { groupBy: 'assignee', status: 'in:s1' },
        expect.any(AbortSignal),
      );
    });

    it('never sends pagination params on a summary', async () => {
      await callQueryFn(query.teamIssuesSummary('w1', 't1', summaryParams()));

      const sent = repo.getTeamIssuesSummary.mock.calls[0][2];
      expect('limit' in sent).toBe(false);
      expect('sort' in sent).toBe(false);
    });

    it('scopes project and personal summaries correctly', async () => {
      await callQueryFn(
        query.projectIssuesSummary('w1', 'p1', summaryParams()),
      );
      expect(repo.getProjectIssuesSummary).toHaveBeenCalledWith('w1', 'p1', {
        groupBy: 'status',
      });

      await callQueryFn(query.myIssuesSummary('w1', summaryParams()));
      expect(repo.getMyIssuesSummary).toHaveBeenCalledWith(
        'w1',
        { groupBy: 'status' },
        expect.any(AbortSignal),
      );
    });
  });
});
