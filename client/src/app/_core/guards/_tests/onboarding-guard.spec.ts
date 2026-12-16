import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  Router,
  RouterStateSnapshot,
} from '@angular/router';
import { CurrentUserRepo } from '@core/api/current-user-repo';
import { onboardingGuard } from '@core/guards/onboarding-guard';
import { makeWorkspace } from '@testing/fixtures';

describe('onboardingGuard', () => {
  const currentUserRepo = { getMyWorkspaces: vi.fn() };
  const router = { createUrlTree: vi.fn((commands) => ({ commands })) };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        { provide: Router, useValue: router },
        { provide: CurrentUserRepo, useValue: currentUserRepo },
      ],
    });
  });

  const run = () =>
    TestBed.runInInjectionContext(() =>
      onboardingGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    );

  it('shows onboarding to a user with no workspaces', async () => {
    currentUserRepo.getMyWorkspaces.mockResolvedValue([]);

    await expect(run()).resolves.toBe(true);
    expect(router.createUrlTree).not.toHaveBeenCalled();
  });

  it('redirects a user who already has a workspace into their first one', async () => {
    currentUserRepo.getMyWorkspaces.mockResolvedValue([
      makeWorkspace({ id: 'w1' }),
      makeWorkspace({ id: 'w2' }),
    ]);

    await run();

    expect(router.createUrlTree).toHaveBeenCalledWith(['/workspaces', 'w1']);
  });
});
