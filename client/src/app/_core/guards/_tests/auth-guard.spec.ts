import {
  ActivatedRouteSnapshot,
  Router,
  RouterStateSnapshot,
} from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { authGuard } from '@core/guards/auth-guard';
import { stubNoSession, stubSession } from '@testing/supabase';

describe('authGuard', () => {
  const router = { navigate: vi.fn().mockResolvedValue(true) };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: Router, useValue: router }],
    });
  });

  const run = () =>
    TestBed.runInInjectionContext(() =>
      authGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    );

  it('lets an authenticated user through', async () => {
    stubSession();

    await expect(run()).resolves.toBe(true);
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('sends an anonymous visitor to the login page', async () => {
    stubNoSession();

    await expect(run()).resolves.toBe(false);
    expect(router.navigate).toHaveBeenCalledWith(['/login']);
  });

  it('waits for the redirect before reporting the decision', async () => {
    // Returning false before the navigation settles would let the guarded
    // component start rendering behind the login page.
    stubNoSession();
    let resolveNavigation!: (value: boolean) => void;
    router.navigate.mockReturnValue(
      new Promise<boolean>((r) => (resolveNavigation = r)),
    );

    let settled = false;
    const pending = Promise.resolve(run()).then((result) => {
      settled = true;
      return result;
    });
    await Promise.resolve();
    expect(settled).toBe(false);

    resolveNavigation(true);
    await expect(pending).resolves.toBe(false);
  });
});
