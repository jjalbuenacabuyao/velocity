import { TestBed } from '@angular/core/testing';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { TeamRepo } from '@core/api/team-repo';
import { TeamMemberMutation } from '@core/mutations/team-member-mutation';
import { TeamQuery } from '@core/queries/team-query';
import { flushAsync, runMutation } from '@testing/query';

type Member = { id: string; role: string; isLeader?: boolean };

describe('TeamMemberMutation', () => {
  const repo = {
    addTeamMember: vi.fn(),
    removeTeamMember: vi.fn(),
    setTeamMemberRole: vi.fn(),
  };

  let mutation: TeamMemberMutation;
  let client: QueryClient;
  let key: readonly unknown[];
  let seeded: Member[];

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: TeamRepo, useValue: repo }],
    });
    mutation = TestBed.inject(TeamMemberMutation);
    client = TestBed.inject(QueryClient);
    key = TestBed.inject(TeamQuery).keys.teamMembers('t1');

    seeded = [
      { id: 'u1', role: 'member', isLeader: false },
      { id: 'u2', role: 'member', isLeader: false },
    ];
    client.setQueryData(key, seeded);
  });

  const cached = () => client.getQueryData<Member[]>(key)!;

  it('scopes every key by team', () => {
    expect(mutation.keys.add('t1')).toEqual(['team-member', 'add', 't1']);
    expect(mutation.keys.remove('t1')).toEqual(['team-member', 'remove', 't1']);
    expect(mutation.keys.setRole('t1')).toEqual([
      'team-member',
      'set-role',
      't1',
    ]);
    expect(mutation.keys.add('t1')).not.toEqual(mutation.keys.add('t2'));
  });

  describe('add', () => {
    it('appends the member returned by the server', async () => {
      repo.addTeamMember.mockResolvedValue({ id: 'u3', role: 'member' });

      await runMutation(client, mutation.add('w1', 't1'), {
        userId: 'u3',
      } as never);

      expect(cached().map((member) => member.id)).toEqual(['u1', 'u2', 'u3']);
    });

    it('ignores a member already in the list', async () => {
      // The realtime echo can land first; adding twice would duplicate the row.
      repo.addTeamMember.mockResolvedValue({ id: 'u1', role: 'member' });

      await runMutation(client, mutation.add('w1', 't1'), {
        userId: 'u1',
      } as never);

      expect(cached().map((member) => member.id)).toEqual(['u1', 'u2']);
    });

    it('starts from an empty list when nothing was cached', async () => {
      client.removeQueries({ queryKey: key });
      repo.addTeamMember.mockResolvedValue({ id: 'u3', role: 'member' });

      await runMutation(client, mutation.add('w1', 't1'), {
        userId: 'u3',
      } as never);

      expect(cached().map((member) => member.id)).toEqual(['u3']);
    });

    it('invalidates on settle', async () => {
      const invalidate = vi.spyOn(client, 'invalidateQueries');
      repo.addTeamMember.mockResolvedValue({ id: 'u3', role: 'member' });

      await runMutation(client, mutation.add('w1', 't1'), {
        userId: 'u3',
      } as never);

      expect(invalidate).toHaveBeenCalledWith({ queryKey: key });
    });
  });

  describe('remove', () => {
    it('drops the member optimistically', async () => {
      let resolve!: () => void;
      repo.removeTeamMember.mockReturnValue(
        new Promise<void>((r) => (resolve = r)),
      );

      const pending = runMutation(client, mutation.remove('w1', 't1'), {
        userId: 'u1',
      });
      await flushAsync();

      expect(cached().map((member) => member.id)).toEqual(['u2']);

      resolve();
      await pending;
      expect(repo.removeTeamMember).toHaveBeenCalledWith('w1', 't1', 'u1');
    });

    it('restores the member when the removal fails', async () => {
      repo.removeTeamMember.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.remove('w1', 't1'), { userId: 'u1' });

      expect(cached()).toEqual(seeded);
    });
  });

  describe('setRole', () => {
    it('derives isLeader from the new role', async () => {
      repo.setTeamMemberRole.mockResolvedValue({ id: 'u1', role: 'lead' });

      await runMutation(client, mutation.setRole('w1', 't1'), {
        userId: 'u1',
        role: 'lead' as never,
      });

      expect(cached()[0]).toMatchObject({ role: 'lead', isLeader: true });
      expect(repo.setTeamMemberRole).toHaveBeenCalledWith('w1', 't1', 'u1', {
        role: 'lead',
      });
    });

    it('clears isLeader when demoting', async () => {
      client.setQueryData(key, [{ id: 'u1', role: 'lead', isLeader: true }]);
      repo.setTeamMemberRole.mockResolvedValue({ id: 'u1', role: 'member' });

      await runMutation(client, mutation.setRole('w1', 't1'), {
        userId: 'u1',
        role: 'member' as never,
      });

      expect(cached()[0]).toMatchObject({ role: 'member', isLeader: false });
    });

    it('rolls back a failed role change', async () => {
      repo.setTeamMemberRole.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.setRole('w1', 't1'), {
        userId: 'u1',
        role: 'lead' as never,
      });

      expect(cached()).toEqual(seeded);
    });
  });
});
