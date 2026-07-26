import { HttpTestingController } from '@angular/common/http/testing';
import { StatusRepo } from '@core/api/status-repo';
import { StatusType } from '@_shared/types';
import { makeStatus } from '@testing/fixtures';
import { expectCall, injectRepo } from '@testing/http';

describe('StatusRepo', () => {
  let repo: StatusRepo;
  let http: HttpTestingController;

  beforeEach(() => ({ repo, http } = injectRepo(StatusRepo)));
  afterEach(() => http.verify());

  it('lists the statuses of a workspace', async () => {
    const statuses = [makeStatus()];

    await expect(
      expectCall(
        http,
        repo.getWorkspaceStatuses('w1'),
        { method: 'GET', url: '/api/workspaces/w1/statuses' },
        statuses,
      ),
    ).resolves.toEqual(statuses);
  });

  it('creates a status with the request as the body', async () => {
    const req = {
      name: 'Todo',
      order: 'm',
      statusType: StatusType.Backlog,
      color: 'gray',
    };
    const created = makeStatus(req);

    await expect(
      expectCall(
        http,
        repo.createStatus('w1', req),
        { method: 'POST', url: '/api/workspaces/w1/statuses', body: req },
        created,
      ),
    ).resolves.toEqual(created);
  });

  it('patches a status by id', async () => {
    await expectCall(http, repo.updateStatus('w1', 's1', { name: 'Doing' }), {
      method: 'PATCH',
      url: '/api/workspaces/w1/statuses/s1',
      body: { name: 'Doing' },
    });
  });

  it('sends a partial patch untouched', async () => {
    await expectCall(http, repo.updateStatus('w1', 's1', { order: 'z' }), {
      method: 'PATCH',
      url: '/api/workspaces/w1/statuses/s1',
      body: { order: 'z' },
    });
  });

  it('deletes a status by id', async () => {
    await expectCall(http, repo.deleteStatus('w1', 's1'), {
      method: 'DELETE',
      url: '/api/workspaces/w1/statuses/s1',
    });
  });

  it('scopes every call to the workspace it was given', async () => {
    await expectCall(http, repo.getWorkspaceStatuses('w2'), {
      method: 'GET',
      url: '/api/workspaces/w2/statuses',
    });
  });

  it('rejects when the server fails', async () => {
    const pending = repo.getWorkspaceStatuses('w1');
    http
      .expectOne('/api/workspaces/w1/statuses')
      .flush({ error: 'nope' }, { status: 500, statusText: 'Server Error' });

    await expect(pending).rejects.toMatchObject({ status: 500 });
  });
});
