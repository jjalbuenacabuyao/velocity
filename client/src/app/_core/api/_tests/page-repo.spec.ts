import { HttpTestingController } from '@angular/common/http/testing';
import { PageRepo } from '@core/api/page-repo';
import { makePage, makePageSummary } from '@testing/fixtures';
import { expectCall, injectRepo } from '@testing/http';

describe('PageRepo', () => {
  let repo: PageRepo;
  let http: HttpTestingController;

  beforeEach(() => ({ repo, http } = injectRepo(PageRepo)));
  afterEach(() => http.verify());

  it('lists the workspace pages', async () => {
    const pages = [makePageSummary()];

    await expect(
      expectCall(
        http,
        repo.getWorkspacePages('w1'),
        { method: 'GET', url: '/api/workspaces/w1/pages' },
        pages,
      ),
    ).resolves.toEqual(pages);
  });

  it('lists the pages of a team under the team path', async () => {
    const pages = [makePageSummary({ teamId: 't1' })];

    await expect(
      expectCall(
        http,
        repo.getTeamPages('w1', 't1'),
        { method: 'GET', url: '/api/workspaces/w1/teams/t1/pages' },
        pages,
      ),
    ).resolves.toEqual(pages);
  });

  it('reads one page from the workspace path whatever its scope', async () => {
    // Detail, update and delete hang off the workspace group for team pages
    // too — the row already knows its team.
    const page = makePage({ teamId: 't1' });

    await expect(
      expectCall(
        http,
        repo.getPageById('w1', 'p1'),
        { method: 'GET', url: '/api/workspaces/w1/pages/p1' },
        page,
      ),
    ).resolves.toEqual(page);
  });

  it('creates a workspace page', async () => {
    const req = { title: 'Roadmap' };

    await expectCall(http, repo.createWorkspacePage('w1', req), {
      method: 'POST',
      url: '/api/workspaces/w1/pages',
      body: req,
    });
  });

  it('creates a team page under the team path', async () => {
    const req = { title: 'Retro notes', content: '<p>Hi</p>' };

    await expectCall(http, repo.createTeamPage('w1', 't1', req), {
      method: 'POST',
      url: '/api/workspaces/w1/teams/t1/pages',
      body: req,
    });
  });

  it('patches a page with only the fields being changed', async () => {
    await expectCall(http, repo.updatePage('w1', 'p1', { title: 'Renamed' }), {
      method: 'PATCH',
      url: '/api/workspaces/w1/pages/p1',
      body: { title: 'Renamed' },
    });
  });

  it('deletes a page by id', async () => {
    await expectCall(http, repo.deletePage('w1', 'p1'), {
      method: 'DELETE',
      url: '/api/workspaces/w1/pages/p1',
    });
  });
});
