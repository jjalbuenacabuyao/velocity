import { TestBed } from '@angular/core/testing';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { PageRepo } from '@core/api/page-repo';
import { PageMutation } from '@core/mutations/page-mutation';
import { PageQuery } from '@core/queries/page-query';
import { Page, PageSummary } from '@_shared/types';
import { makePage, makePageSummary } from '@testing/fixtures';
import { runMutation } from '@testing/query';

describe('PageMutation', () => {
  const repo = {
    createWorkspacePage: vi.fn(),
    createTeamPage: vi.fn(),
    updatePage: vi.fn(),
    deletePage: vi.fn(),
  };

  let mutation: PageMutation;
  let query: PageQuery;
  let client: QueryClient;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: PageRepo, useValue: repo }],
    });
    mutation = TestBed.inject(PageMutation);
    query = TestBed.inject(PageQuery);
    client = TestBed.inject(QueryClient);
  });

  const workspaceList = () =>
    client.getQueryData<PageSummary[]>(query.keys.workspacePages('w1'));
  const teamList = () =>
    client.getQueryData<PageSummary[]>(query.keys.teamPages('w1', 't1'));
  const detail = (pageId: string) =>
    client.getQueryData<Page>(query.keys.page('w1', pageId));

  const seedWorkspaceList = () => {
    client.setQueryData(query.keys.workspacePages('w1'), [
      makePageSummary({ id: 'p1', title: 'Roadmap' }),
      makePageSummary({ id: 'p2', title: 'Notes' }),
    ]);
  };

  it('keys create globally and update/delete by page', () => {
    expect(mutation.keys.create).toEqual(['page', 'create']);
    expect(mutation.keys.update('p1')).toEqual(['page', 'update', 'p1']);
    expect(mutation.keys.delete('p1')).not.toEqual(mutation.keys.delete('p2'));
  });

  describe('create', () => {
    it('posts to the workspace endpoint when there is no team', async () => {
      repo.createWorkspacePage.mockResolvedValue(makePage({ id: 'p3' }));

      await runMutation(client, mutation.create('w1', null), {
        title: 'Fresh',
      });

      expect(repo.createWorkspacePage).toHaveBeenCalledWith('w1', {
        title: 'Fresh',
      });
      expect(repo.createTeamPage).not.toHaveBeenCalled();
    });

    it('posts to the team endpoint when a team is given', async () => {
      repo.createTeamPage.mockResolvedValue(
        makePage({ id: 'p3', teamId: 't1' }),
      );

      await runMutation(client, mutation.create('w1', 't1'), {
        title: 'Fresh',
      });

      expect(repo.createTeamPage).toHaveBeenCalledWith('w1', 't1', {
        title: 'Fresh',
      });
      expect(repo.createWorkspacePage).not.toHaveBeenCalled();
    });

    it('prepends the new page to its own list, newest first', async () => {
      seedWorkspaceList();
      repo.createWorkspacePage.mockResolvedValue(
        makePage({ id: 'p3', title: 'Fresh' }),
      );

      await runMutation(client, mutation.create('w1', null), {
        title: 'Fresh',
      });

      expect(workspaceList()!.map((page) => page.id)).toEqual([
        'p3',
        'p1',
        'p2',
      ]);
    });

    it('adds a team page to the team list, not the workspace one', async () => {
      seedWorkspaceList();
      client.setQueryData(query.keys.teamPages('w1', 't1'), []);
      repo.createTeamPage.mockResolvedValue(
        makePage({ id: 'p3', teamId: 't1' }),
      );

      await runMutation(client, mutation.create('w1', 't1'), {
        title: 'Fresh',
      });

      expect(teamList()!.map((page) => page.id)).toEqual(['p3']);
      expect(workspaceList()!.map((page) => page.id)).toEqual(['p1', 'p2']);
    });

    it('strips the body out of the row it puts in the list', async () => {
      seedWorkspaceList();
      repo.createWorkspacePage.mockResolvedValue(
        makePage({ id: 'p3', content: '<p>Long document</p>' }),
      );

      await runMutation(client, mutation.create('w1', null), {
        title: 'Fresh',
      });

      const row = workspaceList()![0] as Record<string, unknown>;
      expect('content' in row).toBe(false);
      expect('workspaceId' in row).toBe(false);
    });

    it('seeds an empty list cache', async () => {
      repo.createWorkspacePage.mockResolvedValue(makePage({ id: 'p3' }));

      await runMutation(client, mutation.create('w1', null), {
        title: 'Fresh',
      });

      expect(workspaceList()!.map((page) => page.id)).toEqual(['p3']);
    });

    it('seeds the detail cache so the editor opens without a round-trip', async () => {
      const created = makePage({ id: 'p3', content: '<p>Body</p>' });
      repo.createWorkspacePage.mockResolvedValue(created);

      await runMutation(client, mutation.create('w1', null), {
        title: 'Fresh',
      });

      expect(detail('p3')).toEqual(created);
    });
  });

  describe('update', () => {
    beforeEach(() => {
      seedWorkspaceList();
      client.setQueryData(
        query.keys.page('w1', 'p1'),
        makePage({ id: 'p1', title: 'Roadmap', content: '<p>Old</p>' }),
      );
    });

    it('renames the row in the list before the request settles', async () => {
      let listDuringRequest: PageSummary[] | undefined;
      repo.updatePage.mockImplementation(() => {
        listDuringRequest = workspaceList();
        return Promise.resolve(makePage({ id: 'p1', title: 'Renamed' }));
      });

      await runMutation(client, mutation.update('w1', 'p1', null), {
        title: 'Renamed',
      });

      expect(listDuringRequest!.map((page) => page.title)).toEqual([
        'Renamed',
        'Notes',
      ]);
    });

    it('leaves the list alone for a body-only edit', async () => {
      repo.updatePage.mockResolvedValue(
        makePage({ id: 'p1', title: 'Roadmap', content: '<p>New</p>' }),
      );

      await runMutation(client, mutation.update('w1', 'p1', null), {
        content: '<p>New</p>',
      });

      expect(workspaceList()!.map((page) => page.title)).toEqual([
        'Roadmap',
        'Notes',
      ]);
    });

    it('replaces the cached page with what the server returned', async () => {
      const saved = makePage({
        id: 'p1',
        title: 'Renamed',
        updatedById: 'user-9',
      });
      repo.updatePage.mockResolvedValue(saved);

      await runMutation(client, mutation.update('w1', 'p1', null), {
        title: 'Renamed',
      });

      expect(detail('p1')).toEqual(saved);
    });

    it('rolls the title back in both caches when the save fails', async () => {
      repo.updatePage.mockRejectedValue(new Error('nope'));

      await runMutation(client, mutation.update('w1', 'p1', null), {
        title: 'Renamed',
      });

      expect(workspaceList()!.map((page) => page.title)).toEqual([
        'Roadmap',
        'Notes',
      ]);
      expect(detail('p1')!.title).toBe('Roadmap');
    });

    it('rolls the body back when the save fails', async () => {
      repo.updatePage.mockRejectedValue(new Error('nope'));

      await runMutation(client, mutation.update('w1', 'p1', null), {
        content: '<p>New</p>',
      });

      expect(detail('p1')!.content).toBe('<p>Old</p>');
    });

    it('patches the team list when the page belongs to a team', async () => {
      client.setQueryData(query.keys.teamPages('w1', 't1'), [
        makePageSummary({ id: 'p1', title: 'Roadmap', teamId: 't1' }),
      ]);
      repo.updatePage.mockResolvedValue(makePage({ id: 'p1' }));

      await runMutation(client, mutation.update('w1', 'p1', 't1'), {
        title: 'Renamed',
      });

      expect(teamList()!.map((page) => page.title)).toEqual(['Renamed']);
    });
  });

  describe('delete', () => {
    beforeEach(() => {
      seedWorkspaceList();
      client.setQueryData(query.keys.page('w1', 'p1'), makePage({ id: 'p1' }));
    });

    it('drops the row before the request settles', async () => {
      let listDuringRequest: PageSummary[] | undefined;
      repo.deletePage.mockImplementation(() => {
        listDuringRequest = workspaceList();
        return Promise.resolve(null);
      });

      await runMutation(client, mutation.delete('w1', 'p1', null), undefined);

      expect(listDuringRequest!.map((page) => page.id)).toEqual(['p2']);
    });

    it('forgets the cached document once the delete succeeds', async () => {
      repo.deletePage.mockResolvedValue(null);

      await runMutation(client, mutation.delete('w1', 'p1', null), undefined);

      expect(detail('p1')).toBeUndefined();
    });

    it('puts the row back when the delete fails', async () => {
      repo.deletePage.mockRejectedValue(new Error('nope'));

      await runMutation(client, mutation.delete('w1', 'p1', null), undefined);

      expect(workspaceList()!.map((page) => page.id)).toEqual(['p1', 'p2']);
      expect(detail('p1')).toBeDefined();
    });

    it('deletes through the workspace route whatever the scope', async () => {
      client.setQueryData(query.keys.teamPages('w1', 't1'), [
        makePageSummary({ id: 'p1', teamId: 't1' }),
      ]);
      repo.deletePage.mockResolvedValue(null);

      await runMutation(client, mutation.delete('w1', 'p1', 't1'), undefined);

      expect(repo.deletePage).toHaveBeenCalledWith('w1', 'p1');
      expect(teamList()).toEqual([]);
    });
  });
});
