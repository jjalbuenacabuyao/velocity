import { TestBed } from '@angular/core/testing';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { PageRepo } from '@core/api/page-repo';
import { PageQuery } from '@core/queries/page-query';
import { STALE_TIME } from '@core/config';
import { Page } from '@_shared/types';
import { makePage, makePageSummary } from '@testing/fixtures';
import { callQueryFn } from '@testing/query';

describe('PageQuery', () => {
  const repo = {
    getWorkspacePages: vi.fn(),
    getTeamPages: vi.fn(),
    getPageById: vi.fn(),
  };

  let query: PageQuery;
  let client: QueryClient;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: PageRepo, useValue: repo }],
    });
    query = TestBed.inject(PageQuery);
    client = TestBed.inject(QueryClient);
  });

  describe('keys', () => {
    it('nests every page key under the workspace prefix', () => {
      const prefix = query.keys.allPages('w1');

      for (const key of [
        query.keys.workspacePages('w1'),
        query.keys.teamPages('w1', 't1'),
        query.keys.page('w1', 'p1'),
      ]) {
        expect(key.slice(0, prefix.length)).toEqual(prefix);
      }
    });

    it('separates the two list scopes', () => {
      expect(query.keys.workspacePages('w1')).not.toEqual(
        query.keys.teamPages('w1', 't1'),
      );
      expect(query.keys.teamPages('w1', 't1')).not.toEqual(
        query.keys.teamPages('w1', 't2'),
      );
    });

    it('scopes keys by workspace as well as by page', () => {
      expect(query.keys.page('w1', 'p1')).not.toEqual(
        query.keys.page('w2', 'p1'),
      );
      expect(query.keys.page('w1', 'p1')).not.toEqual(
        query.keys.page('w1', 'p2'),
      );
    });
  });

  describe('list options', () => {
    it('wires the workspace list to its key and the shared stale time', () => {
      const options = query.getWorkspacePages('w1');

      expect(options.queryKey).toEqual(query.keys.workspacePages('w1'));
      expect(options.staleTime).toBe(STALE_TIME);
    });

    it('fetches the workspace list by workspace alone', async () => {
      const pages = [makePageSummary()];
      repo.getWorkspacePages.mockResolvedValue(pages);

      await expect(callQueryFn(query.getWorkspacePages('w1'))).resolves.toBe(
        pages,
      );
      expect(repo.getWorkspacePages).toHaveBeenCalledWith('w1');
    });

    it('passes both the workspace and the team to the team list', async () => {
      const pages = [makePageSummary({ teamId: 't1' })];
      repo.getTeamPages.mockResolvedValue(pages);

      await expect(callQueryFn(query.getTeamPages('w1', 't1'))).resolves.toBe(
        pages,
      );
      expect(repo.getTeamPages).toHaveBeenCalledWith('w1', 't1');
    });
  });

  describe('detail options', () => {
    it('wires the detail query to its key and stale time', () => {
      const options = query.getPageById('w1', 'p1');

      expect(options.queryKey).toEqual(query.keys.page('w1', 'p1'));
      expect(options.staleTime).toBe(STALE_TIME);
      expect(options.retry).toBeDefined();
    });

    it('fetches one page by workspace and id', async () => {
      const page = makePage();
      repo.getPageById.mockResolvedValue(page);

      await expect(callQueryFn(query.getPageById('w1', 'p1'))).resolves.toBe(
        page,
      );
      expect(repo.getPageById).toHaveBeenCalledWith('w1', 'p1');
    });
  });

  describe('placeholder data', () => {
    /** Runs the query's `placeholderData` the way TanStack would. */
    const seed = (workspaceId: string, pageId: string) => {
      const placeholder = query.getPageById(workspaceId, pageId)
        .placeholderData as () => Page | undefined;

      return placeholder();
    };

    it('seeds the header from the workspace list the page was opened from', () => {
      const summary = makePageSummary({ id: 'p1', title: 'Roadmap' });
      client.setQueryData(query.keys.workspacePages('w1'), [summary]);

      expect(seed('w1', 'p1')).toEqual({
        ...summary,
        workspaceId: 'w1',
        content: '',
      });
    });

    it('seeds from a team list too', () => {
      const summary = makePageSummary({ id: 'p1', teamId: 't1' });
      client.setQueryData(query.keys.teamPages('w1', 't1'), [summary]);

      expect(seed('w1', 'p1')?.teamId).toBe('t1');
    });

    it('leaves the body empty so the query still fetches it', () => {
      const summary = makePageSummary({ id: 'p1' });
      client.setQueryData(query.keys.workspacePages('w1'), [summary]);

      expect(seed('w1', 'p1')?.content).toBe('');
    });

    it('returns nothing when no cached list holds the page', () => {
      client.setQueryData(query.keys.workspacePages('w1'), [
        makePageSummary({ id: 'other' }),
      ]);

      expect(seed('w1', 'p1')).toBeUndefined();
    });

    it('does not read across workspaces', () => {
      client.setQueryData(query.keys.workspacePages('w2'), [
        makePageSummary({ id: 'p1' }),
      ]);

      expect(seed('w1', 'p1')).toBeUndefined();
    });

    it('ignores detail entries, which the prefix also matches', () => {
      // A cached detail is a single page, not a list — treating it as an array
      // would throw here.
      client.setQueryData(
        query.keys.page('w1', 'other'),
        makePage({ id: 'p1' }),
      );

      expect(() => seed('w1', 'p1')).not.toThrow();
      expect(seed('w1', 'p1')).toBeUndefined();
    });
  });
});
