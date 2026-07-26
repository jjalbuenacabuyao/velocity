import { TestBed } from '@angular/core/testing';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { ProjectRepo } from '@core/api/project-repo';
import { ProjectMutation } from '@core/mutations/project-mutation';
import { ProjectQuery } from '@core/queries/project-query';
import { Project } from '@_shared/types';
import { makeProject } from '@testing/fixtures';
import { flushAsync, runMutation } from '@testing/query';

describe('ProjectMutation', () => {
  const repo = {
    createProject: vi.fn(),
    updateProject: vi.fn(),
    deleteProject: vi.fn(),
  };

  let mutation: ProjectMutation;
  let client: QueryClient;
  let listKey: readonly unknown[];
  let detailKey: readonly unknown[];
  let seeded: Project[];
  let seededDetail: Project;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: ProjectRepo, useValue: repo }],
    });
    mutation = TestBed.inject(ProjectMutation);
    client = TestBed.inject(QueryClient);

    const query = TestBed.inject(ProjectQuery);
    listKey = query.keys.workspaceProjects('w1');
    detailKey = query.keys.project('w1', 'p1');

    seeded = [
      makeProject({ id: 'p1', name: 'Apollo' }),
      makeProject({ id: 'p2', name: 'Zeus' }),
    ];
    seededDetail = makeProject({ id: 'p1', name: 'Apollo' });
    client.setQueryData(listKey, seeded);
    client.setQueryData(detailKey, seededDetail);
  });

  const list = () => client.getQueryData<Project[]>(listKey)!;
  const detail = () => client.getQueryData<Project>(detailKey)!;

  it('scopes update and delete keys by project', () => {
    expect(mutation.keys.create).toEqual(['project', 'create']);
    expect(mutation.keys.update('p1')).toEqual(['project', 'update', 'p1']);
    expect(mutation.keys.delete('p1')).not.toEqual(mutation.keys.delete('p2'));
  });

  describe('create', () => {
    it('appends the created project to the workspace list', async () => {
      repo.createProject.mockResolvedValue(makeProject({ id: 'p3' }));

      await runMutation(client, mutation.create('w1'), {
        name: 'Hermes',
        description: '',
        teamId: 't1',
      });

      expect(list().map((project) => project.id)).toEqual(['p1', 'p2', 'p3']);
    });

    it('starts the list from empty when nothing was cached', async () => {
      client.removeQueries({ queryKey: listKey });
      repo.createProject.mockResolvedValue(makeProject({ id: 'p3' }));

      await runMutation(client, mutation.create('w1'), {
        name: 'Hermes',
        description: '',
        teamId: 't1',
      });

      expect(list().map((project) => project.id)).toEqual(['p3']);
    });

    it('restores the snapshot when the create fails', async () => {
      repo.createProject.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.create('w1'), {
        name: 'Hermes',
        description: '',
        teamId: 't1',
      });

      expect(list()).toEqual(seeded);
    });
  });

  describe('update', () => {
    it('patches both the list entry and the detail cache', async () => {
      // The project page reads the detail cache while the sidebar reads the
      // list, so an edit has to move both or the two views disagree.
      let resolve!: (value: Project) => void;
      repo.updateProject.mockReturnValue(
        new Promise<Project>((r) => (resolve = r)),
      );

      const pending = runMutation(client, mutation.update('w1', 'p1'), {
        name: 'Renamed',
      });
      await flushAsync();

      expect(list()[0].name).toBe('Renamed');
      expect(detail().name).toBe('Renamed');

      resolve(makeProject({ id: 'p1', name: 'Renamed' }));
      await pending;
    });

    it('replaces the detail cache with the server response on success', async () => {
      const fromServer = makeProject({ id: 'p1', name: 'Server name' });
      repo.updateProject.mockResolvedValue(fromServer);

      await runMutation(client, mutation.update('w1', 'p1'), {
        name: 'Renamed',
      });

      expect(detail()).toEqual(fromServer);
    });

    it('rolls both caches back when the update fails', async () => {
      repo.updateProject.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.update('w1', 'p1'), {
        name: 'Renamed',
      });

      expect(list()).toEqual(seeded);
      expect(detail()).toEqual(seededDetail);
    });

    it('leaves the detail cache alone when it was never populated', async () => {
      client.removeQueries({ queryKey: detailKey });
      repo.updateProject.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.update('w1', 'p1'), {
        name: 'Renamed',
      });

      expect(client.getQueryData(detailKey)).toBeUndefined();
    });

    it('invalidates the list key the query service builds', async () => {
      const invalidate = vi.spyOn(client, 'invalidateQueries');
      repo.updateProject.mockResolvedValue(makeProject());

      await runMutation(client, mutation.update('w1', 'p1'), { name: 'X' });

      expect(invalidate).toHaveBeenCalledWith({
        queryKey: TestBed.inject(ProjectQuery).keys.workspaceProjects('w1'),
      });
    });
  });

  describe('delete', () => {
    it('removes the project optimistically', async () => {
      let resolve!: () => void;
      repo.deleteProject.mockReturnValue(
        new Promise<void>((r) => (resolve = r)),
      );

      const pending = runMutation(
        client,
        mutation.delete('w1', 'p1'),
        undefined,
      );
      await flushAsync();

      expect(list().map((project) => project.id)).toEqual(['p2']);

      resolve();
      await pending;
    });

    it('restores the project when the delete fails', async () => {
      repo.deleteProject.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.delete('w1', 'p1'), undefined);

      expect(list()).toEqual(seeded);
      expect(repo.deleteProject).toHaveBeenCalledWith('w1', 'p1');
    });
  });
});
