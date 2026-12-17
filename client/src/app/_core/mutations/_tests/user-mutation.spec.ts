import { TestBed } from '@angular/core/testing';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { CurrentUserRepo } from '@core/api/current-user-repo';
import { UserMutation } from '@core/mutations/user-mutation';
import { CurrentUserQuery } from '@core/queries/current-user-query';
import { User } from '@_shared/types';
import { makeUser } from '@testing/fixtures';
import { runMutation } from '@testing/query';

describe('UserMutation', () => {
  const currentUserRepo = {
    deleteMe: vi.fn(),
    uploadThumbnail: vi.fn(),
    removeThumbnail: vi.fn(),
  };

  let mutation: UserMutation;
  let client: QueryClient;
  let key: readonly unknown[];
  let seeded: User;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: CurrentUserRepo, useValue: currentUserRepo }],
    });
    mutation = TestBed.inject(UserMutation);
    client = TestBed.inject(QueryClient);
    key = TestBed.inject(CurrentUserQuery).keys.me;

    seeded = makeUser({ id: 'u1', thumbnail: 'https://cdn/old.png' });
    client.setQueryData(key, seeded);
  });

  const cached = () => client.getQueryData<User>(key)!;

  describe('deleteAccount', () => {
    it('calls the current-user endpoint', async () => {
      currentUserRepo.deleteMe.mockResolvedValue(undefined);

      await runMutation(client, mutation.deleteAccount(), undefined);

      expect(currentUserRepo.deleteMe).toHaveBeenCalledWith();
    });
  });

  describe('updateThumbnail', () => {
    const picture = new Blob(['jpeg'], { type: 'image/jpeg' });

    it('uploads a picture and caches the returned user', async () => {
      const saved = makeUser({ id: 'u1', thumbnail: '/api/new' });
      currentUserRepo.uploadThumbnail.mockResolvedValue(saved);

      await runMutation(client, mutation.updateThumbnail(), picture);

      expect(currentUserRepo.uploadThumbnail).toHaveBeenCalledWith(picture);
      expect(cached()).toEqual(saved);
    });

    it('removes the picture when there is none', async () => {
      currentUserRepo.removeThumbnail.mockResolvedValue(
        makeUser({ id: 'u1', thumbnail: null }),
      );

      await runMutation(client, mutation.updateThumbnail(), null);

      expect(currentUserRepo.removeThumbnail).toHaveBeenCalledWith();
      expect(cached().thumbnail).toBeNull();
    });

    it('keeps the cached user on failure', async () => {
      currentUserRepo.uploadThumbnail.mockRejectedValue(new Error('boom'));

      await runMutation(client, mutation.updateThumbnail(), picture);

      expect(cached()).toEqual(seeded);
    });

    it('invalidates the identity cache on settle', async () => {
      const invalidate = vi.spyOn(client, 'invalidateQueries');
      currentUserRepo.uploadThumbnail.mockResolvedValue(makeUser());

      await runMutation(client, mutation.updateThumbnail(), picture);

      expect(invalidate).toHaveBeenCalledWith({ queryKey: key });
    });
  });
});
