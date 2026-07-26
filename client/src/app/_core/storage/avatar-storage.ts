import { Service } from '@angular/core';
import { supabase } from '@core/auth';

const BUCKET = 'avatars';

/**
 * Uploads user avatars to the public Supabase Storage `avatars` bucket. The
 * object path is folder-per-user (`<authUserId>/avatar.jpg`) so Storage RLS
 * policies keyed on `auth.uid()` apply, and a stable filename + `upsert` means
 * replacing an avatar overwrites in place instead of accumulating orphans.
 */
@Service()
export class AvatarStorage {
  async upload(blob: Blob): Promise<string> {
    const path = `${await this.userPath()}/avatar.jpg`;

    const { error } = await supabase.storage
      .from(BUCKET)
      .upload(path, blob, {
        upsert: true,
        contentType: 'image/jpeg',
        cacheControl: '3600',
      });
    if (error) throw error;

    // The path is stable, so bust the browser cache with the upload time.
    const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
    return `${data.publicUrl}?t=${Date.now()}`;
  }

  async remove(): Promise<void> {
    await supabase.storage.from(BUCKET).remove([`${await this.userPath()}/avatar.jpg`]);
  }

  private async userPath(): Promise<string> {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');

    return user.id;
  }
}
