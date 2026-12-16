import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  convertToParamMap,
  Router,
  RouterStateSnapshot,
} from '@angular/router';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { CurrentUserRepo } from '@core/api/current-user-repo';
import { UserRepo } from '@core/api/user-repo';
import { adminGuard } from '@core/guards/admin-guard';
import { makeUser } from '@testing/fixtures';

/** A route snapshot chain — the guard walks `parent` looking for workspaceId. */
function routeChain(
  ...params: Record<string, string>[]
): ActivatedRouteSnapshot {
  let parent: ActivatedRouteSnapshot | null = null;

  for (const entry of params) {
    parent = {
      paramMap: convertToParamMap(entry),
      parent,
    } as ActivatedRouteSnapshot;
  }

  return parent!;
}

describe('adminGuard', () => {
  const currentUserRepo = { getMe: vi.fn() };
  const userRepo = { getWorkspaceMembers: vi.fn() };
  const router = { createUrlTree: vi.fn((commands) => ({ commands })) };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        { provide: Router, useValue: router },
        { provide: CurrentUserRepo, useValue: currentUserRepo },
        { provide: UserRepo, useValue: userRepo },
      ],
    });
  });

  const run = (route: ActivatedRouteSnapshot) =>
    TestBed.runInInjectionContext(() =>
      adminGuard(route, {} as RouterStateSnapshot),
    );

  it('lets a workspace admin through', async () => {
    currentUserRepo.getMe.mockResolvedValue(makeUser({ id: 'u1' }));
    userRepo.getWorkspaceMembers.mockResolvedValue([
      { id: 'u1', role: 'admin' },
    ]);

    await expect(run(routeChain({ workspaceId: 'w1' }))).resolves.toBe(true);
    expect(router.createUrlTree).not.toHaveBeenCalled();
  });

  it('redirects a plain member to their own issues', async () => {
    currentUserRepo.getMe.mockResolvedValue(makeUser({ id: 'u1' }));
    userRepo.getWorkspaceMembers.mockResolvedValue([
      { id: 'u1', role: 'member' },
    ]);

    await run(routeChain({ workspaceId: 'w1' }));

    expect(router.createUrlTree).toHaveBeenCalledWith([
      '/workspaces',
      'w1',
      'my-issues',
    ]);
  });

  it('redirects when the user is not a member of the workspace at all', async () => {
    currentUserRepo.getMe.mockResolvedValue(makeUser({ id: 'u1' }));
    userRepo.getWorkspaceMembers.mockResolvedValue([
      { id: 'someone-else', role: 'admin' },
    ]);

    await run(routeChain({ workspaceId: 'w1' }));

    expect(router.createUrlTree).toHaveBeenCalledWith([
      '/workspaces',
      'w1',
      'my-issues',
    ]);
  });

  it('finds the workspace id on an ancestor route segment', async () => {
    // The guarded route is nested well below `workspaces/:workspaceId`, so the
    // id is only reachable by walking up the snapshot chain.
    currentUserRepo.getMe.mockResolvedValue(makeUser({ id: 'u1' }));
    userRepo.getWorkspaceMembers.mockResolvedValue([
      { id: 'u1', role: 'admin' },
    ]);

    const route = routeChain({ workspaceId: 'w1' }, {}, { tab: 'general' });

    await expect(run(route)).resolves.toBe(true);
    expect(userRepo.getWorkspaceMembers).toHaveBeenCalledWith('w1');
  });

  it('falls back to the workspace picker when no id is in the chain', async () => {
    await run(routeChain({}, {}));

    expect(router.createUrlTree).toHaveBeenCalledWith(['/workspaces']);
    expect(currentUserRepo.getMe).not.toHaveBeenCalled();
  });

  it('reuses already-cached data instead of refetching', async () => {
    // `ensureQueryData` must hit the cache; a guard that refetches on every
    // navigation would add a round trip to each route change.
    const client = TestBed.inject(QueryClient);
    client.setQueryData(['me'], makeUser({ id: 'u1' }));
    client.setQueryData(
      ['workspaces', 'w1', 'members'],
      [{ id: 'u1', role: 'admin' }],
    );

    await expect(run(routeChain({ workspaceId: 'w1' }))).resolves.toBe(true);
    expect(currentUserRepo.getMe).not.toHaveBeenCalled();
    expect(userRepo.getWorkspaceMembers).not.toHaveBeenCalled();
  });
});
