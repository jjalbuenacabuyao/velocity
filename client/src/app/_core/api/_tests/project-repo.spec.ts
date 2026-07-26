import { HttpTestingController } from '@angular/common/http/testing';
import { ProjectRepo } from '@core/api/project-repo';
import { makeProject } from '@testing/fixtures';
import { expectCall, injectRepo } from '@testing/http';

describe('ProjectRepo', () => {
  let repo: ProjectRepo;
  let http: HttpTestingController;

  beforeEach(() => ({ repo, http } = injectRepo(ProjectRepo)));
  afterEach(() => http.verify());

  it('fetches one project by id', async () => {
    const project = makeProject();

    await expect(
      expectCall(
        http,
        repo.getProjectById('w1', 'p1'),
        { method: 'GET', url: '/api/workspaces/w1/projects/p1' },
        project,
      ),
    ).resolves.toEqual(project);
  });

  it('lists the projects of a workspace', async () => {
    await expectCall(http, repo.getWorkspaceProjects('w1'), {
      method: 'GET',
      url: '/api/workspaces/w1/projects',
    });
  });

  it('lists the projects of a team', async () => {
    await expectCall(http, repo.getTeamProjects('w1', 't1'), {
      method: 'GET',
      url: '/api/workspaces/w1/teams/t1/projects',
    });
  });

  it('uses a separate endpoint for team projects with progress', async () => {
    // Progress is an expensive aggregate, so it lives behind its own path
    // rather than being folded into the plain team-projects response.
    await expectCall(http, repo.getTeamProjectsWithProgress('w1', 't1'), {
      method: 'GET',
      url: '/api/workspaces/w1/teams/t1/projects/progress',
    });
  });

  it('creates a project', async () => {
    const req = { name: 'Apollo', description: '', teamId: 't1' };

    await expectCall(http, repo.createProject('w1', req), {
      method: 'POST',
      url: '/api/workspaces/w1/projects',
      body: req,
    });
  });

  it('patches a project by id', async () => {
    await expectCall(http, repo.updateProject('w1', 'p1', { name: 'Zeus' }), {
      method: 'PATCH',
      url: '/api/workspaces/w1/projects/p1',
      body: { name: 'Zeus' },
    });
  });

  it('clears nullable project fields with explicit nulls', async () => {
    await expectCall(
      http,
      repo.updateProject('w1', 'p1', { dueDate: null, priorityLevelId: null }),
      {
        method: 'PATCH',
        url: '/api/workspaces/w1/projects/p1',
        body: { dueDate: null, priorityLevelId: null },
      },
    );
  });

  it('deletes a project by id', async () => {
    await expectCall(http, repo.deleteProject('w1', 'p1'), {
      method: 'DELETE',
      url: '/api/workspaces/w1/projects/p1',
    });
  });
});
