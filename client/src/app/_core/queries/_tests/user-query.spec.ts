import { TestBed } from '@angular/core/testing';
import { UserRepo } from '@core/api/user-repo';
import { UserQuery } from '@core/queries/user-query';
import { STALE_TIME } from '@core/config';
import { callQueryFn } from '@testing/query';

describe('UserQuery', () => {
  const repo = { getWorkspaceMembers: vi.fn() };
  let query: UserQuery;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: UserRepo, useValue: repo }],
    });
    query = TestBed.inject(UserQuery);
  });

  it('scopes members under their workspace', () => {
    expect(query.keys.workspaceMembers('w1')).toEqual([
      'workspaces',
      'w1',
      'members',
    ]);
    expect(query.keys.workspaceMembers('w1')).not.toEqual(
      query.keys.workspaceMembers('w2'),
    );
  });

  it('wires the options to the key builder and shared stale time', () => {
    const options = query.getWorkspaceMembers('w1');

    expect(options.queryKey).toEqual(query.keys.workspaceMembers('w1'));
    expect(options.staleTime).toBe(STALE_TIME);
  });

  it('delegates to the repo', async () => {
    const members = [{ userId: 'u1', role: 'admin' }];
    repo.getWorkspaceMembers.mockResolvedValue(members);

    await expect(callQueryFn(query.getWorkspaceMembers('w1'))).resolves.toBe(
      members,
    );
    expect(repo.getWorkspaceMembers).toHaveBeenCalledWith('w1');
  });
});
