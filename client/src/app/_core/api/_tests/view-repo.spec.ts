import { HttpTestingController } from '@angular/common/http/testing';
import { ViewRepo } from '@core/api/view-repo';
import { makeView } from '@testing/fixtures';
import { expectCall, injectRepo } from '@testing/http';

describe('ViewRepo', () => {
  let repo: ViewRepo;
  let http: HttpTestingController;

  beforeEach(() => ({ repo, http } = injectRepo(ViewRepo)));
  afterEach(() => http.verify());

  describe('team views', () => {
    it('filters the list by view type', async () => {
      const views = [makeView()];

      await expect(
        expectCall(
          http,
          repo.getTeamViews('w1', 't1', 'issues'),
          {
            method: 'GET',
            url: '/api/workspaces/w1/teams/t1/views?type=issues',
          },
          views,
        ),
      ).resolves.toEqual(views);
    });

    it('separates sprint views from issue views', async () => {
      await expectCall(http, repo.getTeamViews('w1', 't1', 'sprints'), {
        method: 'GET',
        url: '/api/workspaces/w1/teams/t1/views?type=sprints',
      });
    });

    it('creates a team view', async () => {
      const req = { name: 'My view', type: 'issues' as const, payload: '{}' };

      await expectCall(http, repo.createView('w1', 't1', req), {
        method: 'POST',
        url: '/api/workspaces/w1/teams/t1/views',
        body: req,
      });
    });

    it('patches a team view by id', async () => {
      await expectCall(
        http,
        repo.updateView('w1', 't1', 'v1', { name: 'Renamed' }),
        {
          method: 'PATCH',
          url: '/api/workspaces/w1/teams/t1/views/v1',
          body: { name: 'Renamed' },
        },
      );
    });

    it('deletes a team view by id', async () => {
      await expectCall(http, repo.deleteView('w1', 't1', 'v1'), {
        method: 'DELETE',
        url: '/api/workspaces/w1/teams/t1/views/v1',
      });
    });
  });

  describe('personal views', () => {
    it('carries the workspace as a query param, not a path segment', async () => {
      // Personal views live under /api/me, which has no workspace in its path,
      // so the scope has to travel as a param on every call.
      await expectCall(http, repo.getMyViews('w1', 'issues'), {
        method: 'GET',
        url: '/api/me/views?workspaceId=w1&type=issues',
      });
    });

    it('creates a personal view with the workspace param and a body', async () => {
      const req = { name: 'Mine', type: 'issues' as const, payload: '{}' };

      await expectCall(http, repo.createMyView('w1', req), {
        method: 'POST',
        url: '/api/me/views?workspaceId=w1',
        body: req,
      });
    });

    it('patches a personal view by id', async () => {
      await expectCall(
        http,
        repo.updateMyView('w1', 'v1', { isPrivate: true }),
        {
          method: 'PATCH',
          url: '/api/me/views/v1?workspaceId=w1',
          body: { isPrivate: true },
        },
      );
    });

    it('deletes a personal view by id', async () => {
      await expectCall(http, repo.deleteMyView('w1', 'v1'), {
        method: 'DELETE',
        url: '/api/me/views/v1?workspaceId=w1',
      });
    });
  });
});
