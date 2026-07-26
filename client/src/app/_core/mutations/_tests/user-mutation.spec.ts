import { TestBed } from '@angular/core/testing';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { CurrentUserRepo } from '@core/api/current-user-repo';
import { UserRepo } from '@core/api/user-repo';
import { UserMutation } from '@core/mutations/user-mutation';
import { CurrentUserQuery } from '@core/queries/current-user-query';
import { User } from '@_shared/types';
import { makeUser } from '@testing/fixtures';
import { flushAsync, runMutation } from '@testing/query';

describe('UserMutation', () => {
  const userRepo = { signUp: vi.fn() };
  const currentUserRepo = { deleteMe: vi.fn(), updateMe: vi.fn() };

  let mutation: UserMutation;
  let client: QueryClient;
  let key: readonly unknown[];
  let seeded: User;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        { provide: UserRepo, useValue: userRepo },
        { provide: CurrentUserRepo, useValue: currentUserRepo },
      ],
    });
    mutation = TestBed.inject(UserMutation);
    client = TestBed.inject(QueryClient);
    key = TestBed.inject(CurrentUserQuery).keys.me;

    seeded = makeUser({ id: 'u1', thumbnail: 'https://cdn/old.png' });
    client.setQueryData(key, seeded);
  });

  const cached = () => client.getQueryData<User>(key)!;

  describe('create', () => {
    it('provisions the user without touching the cache', async () => {
      // Signup runs before there is any cached identity to update.
      const invalidate = vi.spyOn(client, 'invalidateQueries');
      userRepo.signUp.mockResolvedValue(makeUser());
      const req = {
        firstName: 'Ada',
        lastName: 'Lovelace',
        email: 'ada@example.com',
      };

      await runMutation(client, mutation.create(), req);

      expect(userRepo.signUp).toHaveBeenCalledWith(req);
      expect(invalidate).not.toHaveBeenCalled();
    });
  });

  describe('deleteAccount', () => {
    it('calls the current-user endpoint', async () => {
      currentUserRepo.deleteMe.mockResolvedValue(undefined);

      await runMutation(client, mutation.deleteAccount(), undefined);

      expect(currentUserRepo.deleteMe).toHaveBeenCalledWith();
    });
  });

  describe('updateThumbnail', () => {
    it('swaps the thumbnail before the request settles', async () => {
      let resolve!: (value: User) => void;
      currentUserRepo.updateMe.mockReturnValue(
        new Promise<User>((r) => (resolve = r)),
      );

      const pending = runMutation(client, mutation.updateThumbnail(), {
        thumbnail: 'https://cdn/new.png',
      });
      await flushAsync();

      expect(cached().thumbnail).toBe('https://cdn/new.png');
      expect(cached().firstName).toBe(seeded.firstName);

      resolve(makeUser());
      await pending;
    });

    it('clears the thumbnail with an explicit null', async () => {
      currentUserRepo.updateMe.mockResolvedValue(makeUser());

      await runMutation(client, mutation.updateThumbnail(), {
        thumbnail: null,
      });

      expect(cached().thumbnail).toBeNull();
      expect(currentUserRepo.updateMe).toHaveBeenCalledWith({
        thumbnail: null,
      });
    });

    it('rolls back on failure', async () => {
      currentUserRepo.updateMe.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.updateThumbnail(), {
        thumbnail: 'https://cdn/new.png',
      });

      expect(cached()).toEqual(seeded);
    });

    it('invalidates the identity cache on settle', async () => {
      const invalidate = vi.spyOn(client, 'invalidateQueries');
      currentUserRepo.updateMe.mockResolvedValue(makeUser());

      await runMutation(client, mutation.updateThumbnail(), {
        thumbnail: 'https://cdn/new.png',
      });

      expect(invalidate).toHaveBeenCalledWith({ queryKey: key });
    });
  });
});
