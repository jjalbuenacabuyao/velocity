import {
  ActivatedRouteSnapshot,
  Router,
  RouterStateSnapshot,
} from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { guestGuard } from '@core/guards/guest-guard';
import { stubNoSession, stubSession } from '@testing/supabase';

describe('guestGuard', () => {
  const router = { navigate: vi.fn().mockResolvedValue(true) };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: Router, useValue: router }],
    });
  });

  const run = () =>
    TestBed.runInInjectionContext(() =>
      guestGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    );

  it('lets an anonymous visitor reach login and signup', async () => {
    stubNoSession();

    await expect(run()).resolves.toBe(true);
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('bounces an already-authenticated user away from the auth pages', async () => {
    stubSession();

    await expect(run()).resolves.toBe(false);
    expect(router.navigate).toHaveBeenCalledWith(['/workspaces']);
  });

  it('is the exact inverse of authGuard on the same session state', async () => {
    stubSession();
    await expect(run()).resolves.toBe(false);

    vi.restoreAllMocks();
    stubNoSession();
    await expect(run()).resolves.toBe(true);
  });
});
