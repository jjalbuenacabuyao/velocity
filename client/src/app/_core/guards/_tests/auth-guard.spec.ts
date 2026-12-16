import {
  ActivatedRouteSnapshot,
  Router,
  RouterStateSnapshot,
} from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { authGuard } from '@core/guards/auth-guard';
import { Session } from '@core/auth';

describe('authGuard', () => {
  const router = { navigate: vi.fn().mockResolvedValue(true) };

  const session = { isSignedIn: vi.fn() };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        { provide: Router, useValue: router },
        { provide: Session, useValue: session },
      ],
    });
  });

  const run = () =>
    TestBed.runInInjectionContext(() =>
      authGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    );

  it('lets an authenticated user through', async () => {
    session.isSignedIn.mockResolvedValue(true);

    await expect(run()).resolves.toBe(true);
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('sends an anonymous visitor to the login page', async () => {
    session.isSignedIn.mockResolvedValue(false);

    await expect(run()).resolves.toBe(false);
    expect(router.navigate).toHaveBeenCalledWith(['/login']);
  });

  it('waits for the redirect before reporting the decision', async () => {
    // Returning false before the navigation settles would let the guarded
    // component start rendering behind the login page.
    session.isSignedIn.mockResolvedValue(false);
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
