import { TestBed } from '@angular/core/testing';
import { UserRepo } from '@core/api/user-repo';
import { AuthProvisioning } from '@core/auth/provisioning';
import { makeUser } from '@testing/fixtures';
import { stubUser } from '@testing/supabase';

describe('AuthProvisioning', () => {
  const repo = { signUp: vi.fn() };
  let provisioning: AuthProvisioning;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: UserRepo, useValue: repo }],
    });
    provisioning = TestBed.inject(AuthProvisioning);
    repo.signUp.mockResolvedValue(makeUser());
  });

  it('provisions the signed-in user from structured name metadata', async () => {
    stubUser({
      email: 'ada@example.com',
      user_metadata: { first_name: 'Ada', last_name: 'Lovelace' },
    });

    await provisioning.ensureCurrentUserProvisioned();

    expect(repo.signUp).toHaveBeenCalledWith({
      firstName: 'Ada',
      lastName: 'Lovelace',
      email: 'ada@example.com',
    });
  });

  it('accepts a partial structured name', async () => {
    stubUser({
      email: 'ada@example.com',
      user_metadata: { first_name: 'Ada' },
    });

    await provisioning.ensureCurrentUserProvisioned();

    expect(repo.signUp).toHaveBeenCalledWith(
      expect.objectContaining({ firstName: 'Ada', lastName: '' }),
    );
  });

  it('splits a legacy full name on the first space', async () => {
    // Accounts created before structured metadata only carry `full_name`.
    stubUser({
      email: 'ada@example.com',
      user_metadata: { full_name: 'Ada Lovelace' },
    });

    await provisioning.ensureCurrentUserProvisioned();

    expect(repo.signUp).toHaveBeenCalledWith(
      expect.objectContaining({ firstName: 'Ada', lastName: 'Lovelace' }),
    );
  });

  it('keeps every remaining word in the last name', async () => {
    stubUser({
      email: 'ada@example.com',
      user_metadata: { full_name: '  Ada  King   Lovelace  ' },
    });

    await provisioning.ensureCurrentUserProvisioned();

    expect(repo.signUp).toHaveBeenCalledWith(
      expect.objectContaining({ firstName: 'Ada', lastName: 'King Lovelace' }),
    );
  });

  it('prefers structured metadata over the legacy full name', async () => {
    stubUser({
      email: 'ada@example.com',
      user_metadata: { first_name: 'Ada', full_name: 'Someone Else' },
    });

    await provisioning.ensureCurrentUserProvisioned();

    expect(repo.signUp).toHaveBeenCalledWith(
      expect.objectContaining({ firstName: 'Ada', lastName: '' }),
    );
  });

  it('falls back to empty names when there is no metadata at all', async () => {
    stubUser({ email: 'ada@example.com', user_metadata: {} });

    await provisioning.ensureCurrentUserProvisioned();

    expect(repo.signUp).toHaveBeenCalledWith({
      firstName: '',
      lastName: '',
      email: 'ada@example.com',
    });
  });

  it('does nothing when there is no signed-in user', async () => {
    stubUser(null);

    await provisioning.ensureCurrentUserProvisioned();

    expect(repo.signUp).not.toHaveBeenCalled();
  });

  it('does nothing when the account has no email', async () => {
    stubUser({ email: undefined as never, user_metadata: {} });

    await provisioning.ensureCurrentUserProvisioned();

    expect(repo.signUp).not.toHaveBeenCalled();
  });

  it('is safe to call repeatedly — the endpoint is idempotent', async () => {
    stubUser({ email: 'ada@example.com', user_metadata: {} });

    await provisioning.ensureCurrentUserProvisioned();
    await provisioning.ensureCurrentUserProvisioned();

    expect(repo.signUp).toHaveBeenCalledTimes(2);
  });
});
