import { HttpTestingController } from '@angular/common/http/testing';
import { WorkspaceRepo } from '@core/api/workspace-repo';
import { makeWorkspace } from '@testing/fixtures';
import { expectCall, injectRepo } from '@testing/http';

describe('WorkspaceRepo', () => {
  let repo: WorkspaceRepo;
  let http: HttpTestingController;

  beforeEach(() => ({ repo, http } = injectRepo(WorkspaceRepo)));
  afterEach(() => http.verify());

  it('fetches one workspace by id', async () => {
    const workspace = makeWorkspace();

    await expect(
      expectCall(
        http,
        repo.getWorkspaceById('w1'),
        { method: 'GET', url: '/api/workspaces/w1' },
        workspace,
      ),
    ).resolves.toEqual(workspace);
  });

  it('creates a workspace against the collection root', async () => {
    const req = { name: 'Acme', description: '' };

    await expectCall(http, repo.createWorkspace(req), {
      method: 'POST',
      url: '/api/workspaces',
      body: req,
    });
  });

  it('deletes a workspace by id', async () => {
    await expectCall(http, repo.deleteWorkspace('w1'), {
      method: 'DELETE',
      url: '/api/workspaces/w1',
    });
  });
});
