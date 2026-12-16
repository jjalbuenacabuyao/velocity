import { HttpTestingController } from '@angular/common/http/testing';
import { IssueRepo } from '@core/api/issue-repo';
import { makeIssue } from '@testing/fixtures';
import { expectCall, injectRepo } from '@testing/http';

describe('IssueRepo', () => {
  let repo: IssueRepo;
  let http: HttpTestingController;

  beforeEach(() => ({ repo, http } = injectRepo(IssueRepo)));
  afterEach(() => http.verify());

  describe('reads', () => {
    it('fetches one issue by id', async () => {
      const issue = makeIssue();

      await expect(
        expectCall(
          http,
          repo.getIssueById('w1', 'i1'),
          { method: 'GET', url: '/api/workspaces/w1/issues/i1' },
          issue,
        ),
      ).resolves.toEqual(issue);
    });

    it('lists issues by team and by project', async () => {
      await expectCall(http, repo.getTeamIssues('w1', 't1'), {
        method: 'GET',
        url: '/api/workspaces/w1/teams/t1/issues',
      });
      await expectCall(http, repo.getProjectIssues('w1', 'p1'), {
        method: 'GET',
        url: '/api/workspaces/w1/projects/p1/issues',
      });
    });

    it('lists sub-issues and both dependency directions', async () => {
      await expectCall(http, repo.getSubIssues('w1', 'i1'), {
        method: 'GET',
        url: '/api/workspaces/w1/issues/i1/sub-issues',
      });
      await expectCall(http, repo.getBlockedByIssues('w1', 'i1'), {
        method: 'GET',
        url: '/api/workspaces/w1/issues/i1/blocked-by',
      });
      await expectCall(http, repo.getBlockingIssues('w1', 'i1'), {
        method: 'GET',
        url: '/api/workspaces/w1/issues/i1/blocking',
      });
    });

    it('percent-encodes a search term', async () => {
      await expectCall(http, repo.searchWorkspaceIssues('w1', 'a b&c'), {
        method: 'GET',
        url: '/api/workspaces/w1/issues?search=a%20b%26c',
      });
    });
  });

  describe('paginated list and summary query strings', () => {
    it('appends the params it was given', async () => {
      await expectCall(
        http,
        repo.getTeamIssuesPage('w1', 't1', { limit: '50', cursor: 'abc' }),
        {
          method: 'GET',
          url: '/api/workspaces/w1/teams/t1/issues/list?limit=50&cursor=abc',
        },
      );
    });

    it('omits empty-valued params rather than sending blanks', async () => {
      await expectCall(
        http,
        repo.getTeamIssuesPage('w1', 't1', { limit: '50', search: '' }),
        {
          method: 'GET',
          url: '/api/workspaces/w1/teams/t1/issues/list?limit=50',
        },
      );
    });

    it('appends nothing at all when every param is empty', async () => {
      await expectCall(
        http,
        repo.getTeamIssuesPage('w1', 't1', { search: '' }),
        {
          method: 'GET',
          url: '/api/workspaces/w1/teams/t1/issues/list',
        },
      );
      await expectCall(http, repo.getTeamIssuesPage('w1', 't1', {}), {
        method: 'GET',
        url: '/api/workspaces/w1/teams/t1/issues/list',
      });
    });

    it('encodes filter tokens that contain reserved characters', async () => {
      await expectCall(
        http,
        repo.getTeamIssuesPage('w1', 't1', { status: 'in:a,b' }),
        {
          method: 'GET',
          url: '/api/workspaces/w1/teams/t1/issues/list?status=in%3Aa%2Cb',
        },
      );
    });

    it('hits the summary endpoint for group counts', async () => {
      const summary = { groups: [], total: 0, storyPointsSum: 0 };

      await expect(
        expectCall(
          http,
          repo.getTeamIssuesSummary('w1', 't1', { groupBy: 'status' }),
          {
            method: 'GET',
            url: '/api/workspaces/w1/teams/t1/issues/summary?groupBy=status',
          },
          summary,
        ),
      ).resolves.toEqual(summary);
    });

    it('scopes project pages and summaries by project', async () => {
      await expectCall(
        http,
        repo.getProjectIssuesPage('w1', 'p1', { limit: '25' }),
        {
          method: 'GET',
          url: '/api/workspaces/w1/projects/p1/issues/list?limit=25',
        },
      );
      await expectCall(
        http,
        repo.getProjectIssuesSummary('w1', 'p1', { groupBy: 'status' }),
        {
          method: 'GET',
          url: '/api/workspaces/w1/projects/p1/issues/summary?groupBy=status',
        },
      );
    });

    it('moves the workspace into the query string for my-issues', async () => {
      // /api/me has no workspace path segment, so the scope travels as a param
      // appended after the caller's own params.
      await expectCall(http, repo.getMyIssuesPage('w1', { limit: '25' }), {
        method: 'GET',
        url: '/api/me/issues/list?limit=25&workspaceId=w1',
      });
      await expectCall(
        http,
        repo.getMyIssuesSummary('w1', { groupBy: 'status' }),
        {
          method: 'GET',
          url: '/api/me/issues/summary?groupBy=status&workspaceId=w1',
        },
      );
    });
  });

  describe('writes', () => {
    it('creates an issue with the order key included', async () => {
      const req = {
        title: 'New',
        description: '',
        statusId: 's1',
        teamId: 't1',
        order: 'm',
      } as never;

      await expectCall(http, repo.createIssue('w1', req), {
        method: 'POST',
        url: '/api/workspaces/w1/issues',
        body: req,
      });
    });

    it('patches an issue by id', async () => {
      await expectCall(
        http,
        repo.updateIssue('w1', 'i1', { title: 'Edited' }),
        {
          method: 'PATCH',
          url: '/api/workspaces/w1/issues/i1',
          body: { title: 'Edited' },
        },
      );
    });

    it('patches dependencies on a dedicated endpoint', async () => {
      // Dependencies are not part of the generic issue patch, so this must not
      // collapse into /issues/:id.
      await expectCall(
        http,
        repo.updateIssueDependencies('w1', 'i1', { blockedByIssueIds: ['i2'] }),
        {
          method: 'PATCH',
          url: '/api/workspaces/w1/issues/i1/dependencies',
          body: { blockedByIssueIds: ['i2'] },
        },
      );
    });

    it('deletes an issue by id', async () => {
      await expectCall(http, repo.deleteIssue('w1', 'i1'), {
        method: 'DELETE',
        url: '/api/workspaces/w1/issues/i1',
      });
    });
  });

  describe('abort signals', () => {
    it('resolves normally when the signal never fires', async () => {
      const controller = new AbortController();
      const issue = makeIssue();

      await expect(
        expectCall(
          http,
          repo.updateIssue('w1', 'i1', { title: 'x' }, controller.signal),
          { method: 'PATCH', url: '/api/workspaces/w1/issues/i1' },
          issue,
        ),
      ).resolves.toEqual(issue);
    });

    it('rejects immediately when handed an already-aborted signal', async () => {
      const controller = new AbortController();
      controller.abort();

      await expect(
        repo.updateIssue('w1', 'i1', { title: 'x' }, controller.signal),
      ).rejects.toMatchObject({ name: 'AbortError' });

      // Nothing was ever sent, so there is no request to verify.
      http.verify();
    });

    it('rejects and cancels the in-flight request when aborted mid-call', async () => {
      const controller = new AbortController();
      const pending = repo.updateIssue(
        'w1',
        'i1',
        { title: 'x' },
        controller.signal,
      );
      const testRequest = http.expectOne('/api/workspaces/w1/issues/i1');

      controller.abort();

      await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
      expect(testRequest.cancelled).toBe(true);
    });

    it('threads the signal through the paginated reads too', async () => {
      const controller = new AbortController();
      const pending = repo.getTeamIssuesPage(
        'w1',
        't1',
        { limit: '25' },
        controller.signal,
      );
      http.expectOne('/api/workspaces/w1/teams/t1/issues/list?limit=25');

      controller.abort();

      await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    });

    it('propagates a server error rather than an abort error', async () => {
      const controller = new AbortController();
      const pending = repo.updateIssue(
        'w1',
        'i1',
        { title: 'x' },
        controller.signal,
      );
      http
        .expectOne('/api/workspaces/w1/issues/i1')
        .flush({ error: 'nope' }, { status: 409, statusText: 'Conflict' });

      await expect(pending).rejects.toMatchObject({ status: 409 });
    });
  });
});
