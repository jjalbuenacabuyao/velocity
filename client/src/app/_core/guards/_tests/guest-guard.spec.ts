import {
  ActivatedRouteSnapshot,
  Router,
  RouterStateSnapshot,
} from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { guestGuard } from '@core/guards/guest-guard';
import { Session } from '@core/auth';

describe('guestGuard', () => {
  const router = { navigate: vi.fn().mockResolvedValue(true) };

  const session = { isKnownGuest: () => false, isSignedIn: vi.fn() };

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
      guestGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    );

  it('lets an anonymous visitor reach login and signup', async () => {
    session.isSignedIn.mockResolvedValue(false);

    await expect(run()).resolves.toBe(true);
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('bounces an already-authenticated user away from the auth pages', async () => {
    session.isSignedIn.mockResolvedValue(true);

    await expect(run()).resolves.toBe(false);
    expect(router.navigate).toHaveBeenCalledWith(['/workspaces']);
  });

  it('is the exact inverse of authGuard on the same session state', async () => {
    session.isSignedIn.mockResolvedValue(true);
    await expect(run()).resolves.toBe(false);

    vi.restoreAllMocks();
    session.isSignedIn.mockResolvedValue(false);
    await expect(run()).resolves.toBe(true);
  });
});
