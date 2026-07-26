import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { ProjectRepo } from '@core/api/project-repo';
import { ProjectQuery } from '@core/queries/project-query';
import { STALE_TIME } from '@core/config';
import { makeProject } from '@testing/fixtures';
import { callQueryFn } from '@testing/query';

describe('ProjectQuery', () => {
  const repo = {
    getProjectById: vi.fn(),
    getWorkspaceProjects: vi.fn(),
    getTeamProjects: vi.fn(),
    getTeamProjectsWithProgress: vi.fn(),
  };
  let query: ProjectQuery;
  let client: QueryClient;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: ProjectRepo, useValue: repo }],
    });
    query = TestBed.inject(ProjectQuery);
    client = TestBed.inject(QueryClient);
  });

  describe('keys', () => {
    it('nests every project key under the workspace projects prefix', () => {
      // This prefix relationship is what `seedFromProjectLists` relies on to
      // sweep every cached list with one `getQueriesData` call.
      const prefix = query.keys.workspaceProjects('w1');

      expect(query.keys.project('w1', 'p1').slice(0, 3)).toEqual(prefix);
      expect(query.keys.teamProjects('w1', 't1').slice(0, 3)).toEqual(prefix);
      expect(
        query.keys.teamProjectsWithProgress('w1', 't1').slice(0, 3),
      ).toEqual(prefix);
    });

    it('nests the progress key under the plain team-projects key', () => {
      expect(query.keys.teamProjectsWithProgress('w1', 't1')).toEqual([
        ...query.keys.teamProjects('w1', 't1'),
        'progress',
      ]);
    });

    it('distinguishes projects, workspaces and teams', () => {
      expect(query.keys.project('w1', 'p1')).not.toEqual(
        query.keys.project('w1', 'p2'),
      );
      expect(query.keys.project('w1', 'p1')).not.toEqual(
        query.keys.project('w2', 'p1'),
      );
      expect(query.keys.teamProjects('w1', 't1')).not.toEqual(
        query.keys.teamProjects('w1', 't2'),
      );
    });
  });

  it('wires every operation to its key builder and the shared stale time', () => {
    expect(query.getProjectById('w1', 'p1').queryKey).toEqual(
      query.keys.project('w1', 'p1'),
    );
    expect(query.getProjectById('w1', 'p1').staleTime).toBe(STALE_TIME);
    expect(query.getWorkspaceProjects('w1').queryKey).toEqual(
      query.keys.workspaceProjects('w1'),
    );
    expect(query.getTeamProjects('w1', 't1').queryKey).toEqual(
      query.keys.teamProjects('w1', 't1'),
    );
    expect(query.getTeamProjectsWithProgress('w1', 't1').queryKey).toEqual(
      query.keys.teamProjectsWithProgress('w1', 't1'),
    );
  });

  it('does not retry a 404 for a single project', () => {
    const retry = query.getProjectById('w1', 'p1').retry as (
      failureCount: number,
      error: Error,
    ) => boolean;

    expect(retry(0, new HttpErrorResponse({ status: 404 }))).toBe(false);
    expect(retry(0, new HttpErrorResponse({ status: 503 }))).toBe(true);
  });

  it('delegates each operation to its own repo method', async () => {
    repo.getProjectById.mockResolvedValue(makeProject());
    repo.getWorkspaceProjects.mockResolvedValue([]);
    repo.getTeamProjects.mockResolvedValue([]);
    repo.getTeamProjectsWithProgress.mockResolvedValue([]);

    await callQueryFn(query.getProjectById('w1', 'p1'));
    expect(repo.getProjectById).toHaveBeenCalledWith('w1', 'p1');

    await callQueryFn(query.getWorkspaceProjects('w1'));
    expect(repo.getWorkspaceProjects).toHaveBeenCalledWith('w1');

    await callQueryFn(query.getTeamProjects('w1', 't1'));
    expect(repo.getTeamProjects).toHaveBeenCalledWith('w1', 't1');

    await callQueryFn(query.getTeamProjectsWithProgress('w1', 't1'));
    expect(repo.getTeamProjectsWithProgress).toHaveBeenCalledWith('w1', 't1');
  });

  describe('seeding a single project from any cached list', () => {
    const project = makeProject({ id: 'p1', name: 'Apollo' });
    const seedOf = (workspaceId: string, projectId: string) =>
      (
        query.getProjectById(workspaceId, projectId)
          .initialData as () => unknown
      )();

    it('seeds from the workspace project list', () => {
      client.setQueryData(query.keys.workspaceProjects('w1'), [project]);

      expect(seedOf('w1', 'p1')).toEqual(project);
    });

    it('seeds from a team project list, thanks to the shared key prefix', () => {
      client.setQueryData(query.keys.teamProjects('w1', 't1'), [project]);

      expect(seedOf('w1', 'p1')).toEqual(project);
    });

    it('seeds nothing from another workspace list', () => {
      client.setQueryData(query.keys.workspaceProjects('w2'), [project]);

      expect(seedOf('w1', 'p1')).toBeUndefined();
    });

    it('seeds nothing when no cached list holds that project', () => {
      client.setQueryData(query.keys.workspaceProjects('w1'), [
        makeProject({ id: 'other' }),
      ]);

      expect(seedOf('w1', 'p1')).toBeUndefined();
    });

    it('ignores cache entries that are not arrays', () => {
      // The single-project entry lives under the same prefix, so the sweep has
      // to skip it rather than call `.find` on an object.
      client.setQueryData(query.keys.project('w1', 'other'), makeProject());

      expect(() => seedOf('w1', 'p1')).not.toThrow();
      expect(seedOf('w1', 'p1')).toBeUndefined();
    });

    it('carries the list freshness across', () => {
      client.setQueryData(query.keys.workspaceProjects('w1'), [project]);

      expect(
        (
          query.getProjectById('w1', 'p1').initialDataUpdatedAt as () =>
            | number
            | undefined
        )(),
      ).toBe(
        client.getQueryState(query.keys.workspaceProjects('w1'))?.dataUpdatedAt,
      );
    });

    it('reports no freshness when nothing was seeded', () => {
      expect(
        (
          query.getProjectById('w1', 'p1').initialDataUpdatedAt as () =>
            | number
            | undefined
        )(),
      ).toBeUndefined();
    });
  });
});
