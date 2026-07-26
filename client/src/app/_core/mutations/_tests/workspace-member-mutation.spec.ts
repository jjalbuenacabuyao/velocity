import { TestBed } from '@angular/core/testing';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { UserRepo } from '@core/api/user-repo';
import { WorkspaceMemberMutation } from '@core/mutations/workspace-member-mutation';
import { UserQuery } from '@core/queries/user-query';
import { flushAsync, runMutation } from '@testing/query';

type Member = { id: string; role: string };

describe('WorkspaceMemberMutation', () => {
  const repo = {
    addWorkspaceMember: vi.fn(),
    updateWorkspaceMemberRole: vi.fn(),
    removeWorkspaceMember: vi.fn(),
  };

  let mutation: WorkspaceMemberMutation;
  let client: QueryClient;
  let key: readonly unknown[];
  let seeded: Member[];

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: UserRepo, useValue: repo }],
    });
    mutation = TestBed.inject(WorkspaceMemberMutation);
    client = TestBed.inject(QueryClient);
    key = TestBed.inject(UserQuery).keys.workspaceMembers('w1');

    seeded = [
      { id: 'u1', role: 'member' },
      { id: 'u2', role: 'admin' },
    ];
    client.setQueryData(key, seeded);
  });

  const cached = () => client.getQueryData<Member[]>(key)!;

  it('scopes every key by workspace', () => {
    expect(mutation.keys.add('w1')).toEqual(['workspace-member', 'add', 'w1']);
    expect(mutation.keys.updateRole('w1')).toEqual([
      'workspace-member',
      'update-role',
      'w1',
    ]);
    expect(mutation.keys.remove('w1')).not.toEqual(mutation.keys.remove('w2'));
  });

  describe('add', () => {
    it('appends the member returned by the server', async () => {
      repo.addWorkspaceMember.mockResolvedValue({ id: 'u3', role: 'member' });

      await runMutation(client, mutation.add('w1'), {
        email: 'new@example.com',
      } as never);

      expect(cached().map((member) => member.id)).toEqual(['u1', 'u2', 'u3']);
    });

    it('ignores a member already in the list', async () => {
      repo.addWorkspaceMember.mockResolvedValue({ id: 'u1', role: 'member' });

      await runMutation(client, mutation.add('w1'), {
        email: 'existing@example.com',
      } as never);

      expect(cached().map((member) => member.id)).toEqual(['u1', 'u2']);
    });

    it('invalidates on settle', async () => {
      const invalidate = vi.spyOn(client, 'invalidateQueries');
      repo.addWorkspaceMember.mockResolvedValue({ id: 'u3', role: 'member' });

      await runMutation(client, mutation.add('w1'), {
        email: 'new@example.com',
      } as never);

      expect(invalidate).toHaveBeenCalledWith({ queryKey: key });
    });
  });

  describe('updateRole', () => {
    it('patches the role optimistically', async () => {
      let resolve!: (value: Member) => void;
      repo.updateWorkspaceMemberRole.mockReturnValue(
        new Promise<Member>((r) => (resolve = r)),
      );

      const pending = runMutation(client, mutation.updateRole('w1'), {
        userId: 'u1',
        role: 'admin' as never,
      });
      await flushAsync();

      expect(cached()[0].role).toBe('admin');

      resolve({ id: 'u1', role: 'admin' });
      await pending;
      expect(repo.updateWorkspaceMemberRole).toHaveBeenCalledWith('w1', 'u1', {
        role: 'admin',
      });
    });

    it('rolls back a failed role change', async () => {
      repo.updateWorkspaceMemberRole.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.updateRole('w1'), {
        userId: 'u1',
        role: 'admin' as never,
      });

      expect(cached()).toEqual(seeded);
    });
  });

  describe('remove', () => {
    it('drops the member optimistically', async () => {
      repo.removeWorkspaceMember.mockResolvedValue(undefined);

      await runMutation(client, mutation.remove('w1'), { userId: 'u1' });

      expect(cached().map((member) => member.id)).toEqual(['u2']);
      expect(repo.removeWorkspaceMember).toHaveBeenCalledWith('w1', 'u1');
    });

    it('restores the member when the removal fails', async () => {
      repo.removeWorkspaceMember.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.remove('w1'), { userId: 'u1' });

      expect(cached()).toEqual(seeded);
    });
  });
});
