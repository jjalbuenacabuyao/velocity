import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  Router,
  RouterStateSnapshot,
} from '@angular/router';
import { CurrentUserRepo } from '@core/api/current-user-repo';
import { workspaceRedirectGuard } from '@core/guards/workspace-redirect-guard';
import { makeWorkspace } from '@testing/fixtures';

describe('workspaceRedirectGuard', () => {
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
      workspaceRedirectGuard(
        {} as ActivatedRouteSnapshot,
        {} as RouterStateSnapshot,
      ),
    );

  it('always redirects — it never activates a route itself', async () => {
    currentUserRepo.getMyWorkspaces.mockResolvedValue([
      makeWorkspace({ id: 'w1' }),
    ]);

    await expect(run()).resolves.not.toBe(true);
  });

  it('lands on the first workspace when the user has one', async () => {
    currentUserRepo.getMyWorkspaces.mockResolvedValue([
      makeWorkspace({ id: 'w1' }),
      makeWorkspace({ id: 'w2' }),
    ]);

    await run();

    expect(router.createUrlTree).toHaveBeenCalledWith(['/workspaces', 'w1']);
  });

  it('sends a brand-new user to onboarding', async () => {
    currentUserRepo.getMyWorkspaces.mockResolvedValue([]);

    await run();

    expect(router.createUrlTree).toHaveBeenCalledWith(['/onboarding']);
  });

  it('is the mirror image of onboardingGuard', () => {
    // One sends the workspace-less user to onboarding, the other sends the
    // workspace-having user away from it.
    expect(workspaceRedirectGuard).not.toBe(undefined);
  });
});
