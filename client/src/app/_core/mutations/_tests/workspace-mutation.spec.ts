import { TestBed } from '@angular/core/testing';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { WorkspaceRepo } from '@core/api/workspace-repo';
import { WorkspaceMutation } from '@core/mutations/workspace-mutation';
import { CurrentUserQuery } from '@core/queries/current-user-query';
import { makeWorkspace } from '@testing/fixtures';
import { runMutation } from '@testing/query';

describe('WorkspaceMutation', () => {
  const repo = { createWorkspace: vi.fn(), deleteWorkspace: vi.fn() };

  let mutation: WorkspaceMutation;
  let client: QueryClient;
  let key: readonly unknown[];

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: WorkspaceRepo, useValue: repo }],
    });
    mutation = TestBed.inject(WorkspaceMutation);
    client = TestBed.inject(QueryClient);
    key = TestBed.inject(CurrentUserQuery).keys.myWorkspaces;
  });

  describe('create', () => {
    it('calls the repo and refreshes the personal workspace list', async () => {
      const invalidate = vi.spyOn(client, 'invalidateQueries');
      repo.createWorkspace.mockResolvedValue(makeWorkspace());
      const req = { name: 'Acme', description: '' };

      await runMutation(client, mutation.create(), req);

      expect(repo.createWorkspace).toHaveBeenCalledWith(req);
      expect(invalidate).toHaveBeenCalledWith({ queryKey: key });
    });

    it('does not refresh when the create fails', async () => {
      const invalidate = vi.spyOn(client, 'invalidateQueries');
      repo.createWorkspace.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.create(), {
        name: 'Acme',
        description: '',
      });

      expect(invalidate).not.toHaveBeenCalled();
    });
  });

  describe('delete', () => {
    it('calls the repo with the id from the variables', async () => {
      const invalidate = vi.spyOn(client, 'invalidateQueries');
      repo.deleteWorkspace.mockResolvedValue(undefined);

      await runMutation(client, mutation.delete(), 'w1');

      expect(repo.deleteWorkspace).toHaveBeenCalledWith('w1');
      expect(invalidate).toHaveBeenCalledWith({ queryKey: key });
    });

    it('does not refresh when the delete fails', async () => {
      const invalidate = vi.spyOn(client, 'invalidateQueries');
      repo.deleteWorkspace.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.delete(), 'w1');

      expect(invalidate).not.toHaveBeenCalled();
    });
  });
});
