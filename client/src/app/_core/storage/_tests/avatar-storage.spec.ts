import { TestBed } from '@angular/core/testing';
import { AvatarStorage } from '@core/storage/avatar-storage';
import { stubStorageBucket, stubUser } from '@testing/supabase';

describe('AvatarStorage', () => {
  let storage: AvatarStorage;

  beforeEach(() => {
    storage = TestBed.inject(AvatarStorage);
    stubUser({ id: 'auth-user-1' });
  });

  describe('upload', () => {
    it('writes to a stable per-user path in the avatars bucket', async () => {
      // Folder-per-user is what makes the `auth.uid()` storage RLS policy
      // apply, and the fixed filename means a replacement overwrites in place
      // rather than accumulating orphans.
      const { bucket, from } = stubStorageBucket();
      const blob = new Blob(['x'], { type: 'image/jpeg' });

      await storage.upload(blob);

      expect(from).toHaveBeenCalledWith('avatars');
      expect(bucket.upload).toHaveBeenCalledWith(
        'auth-user-1/avatar.jpg',
        blob,
        expect.objectContaining({ upsert: true, contentType: 'image/jpeg' }),
      );
    });

    it('returns a cache-busted public URL', async () => {
      stubStorageBucket({
        getPublicUrl: vi
          .fn()
          .mockReturnValue({ data: { publicUrl: 'https://cdn.test/a.jpg' } }),
      });

      const url = await storage.upload(new Blob(['x']));

      expect(url).toMatch(/^https:\/\/cdn\.test\/a\.jpg\?t=\d+$/);
    });

    it('propagates an upload error', async () => {
      const failure = { message: 'quota exceeded' };
      stubStorageBucket({
        upload: vi.fn().mockResolvedValue({ data: null, error: failure }),
      });

      await expect(storage.upload(new Blob(['x']))).rejects.toBe(failure);
    });

    it('refuses to upload when nobody is signed in', async () => {
      stubUser(null);
      const { bucket } = stubStorageBucket();

      await expect(storage.upload(new Blob(['x']))).rejects.toThrow(
        'Not authenticated',
      );
      expect(bucket.upload).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('deletes the current user’s avatar object', async () => {
      const { bucket, from } = stubStorageBucket();

      await storage.remove();

      expect(from).toHaveBeenCalledWith('avatars');
      expect(bucket.remove).toHaveBeenCalledWith(['auth-user-1/avatar.jpg']);
    });

    it('refuses to remove when nobody is signed in', async () => {
      stubUser(null);
      const { bucket } = stubStorageBucket();

      await expect(storage.remove()).rejects.toThrow('Not authenticated');
      expect(bucket.remove).not.toHaveBeenCalled();
    });
  });
});
