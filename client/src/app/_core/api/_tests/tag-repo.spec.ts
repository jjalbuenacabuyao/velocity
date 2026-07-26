import { HttpTestingController } from '@angular/common/http/testing';
import { TagRepo } from '@core/api/tag-repo';
import { makeTag } from '@testing/fixtures';
import { expectCall, injectRepo } from '@testing/http';

describe('TagRepo', () => {
  let repo: TagRepo;
  let http: HttpTestingController;

  beforeEach(() => ({ repo, http } = injectRepo(TagRepo)));
  afterEach(() => http.verify());

  it('lists the tags of a workspace', async () => {
    const tags = [makeTag()];

    await expect(
      expectCall(
        http,
        repo.getWorkspaceTags('w1'),
        { method: 'GET', url: '/api/workspaces/w1/tags' },
        tags,
      ),
    ).resolves.toEqual(tags);
  });

  it('creates a tag', async () => {
    const req = { name: 'bug', color: 'red' };

    await expectCall(http, repo.createTag('w1', req), {
      method: 'POST',
      url: '/api/workspaces/w1/tags',
      body: req,
    });
  });

  it('patches a tag by id', async () => {
    await expectCall(http, repo.updateTag('w1', 't1', { color: 'blue' }), {
      method: 'PATCH',
      url: '/api/workspaces/w1/tags/t1',
      body: { color: 'blue' },
    });
  });

  it('deletes a tag by id', async () => {
    await expectCall(http, repo.deleteTag('w1', 't1'), {
      method: 'DELETE',
      url: '/api/workspaces/w1/tags/t1',
    });
  });
});
