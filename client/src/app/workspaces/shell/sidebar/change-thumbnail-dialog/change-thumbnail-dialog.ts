import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import {
  injectMutation,
  injectQuery,
} from '@tanstack/angular-query-experimental';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialog, HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { UserMutation } from '@core/mutations';
import { CurrentUserQuery } from '@core/queries';
import { AvatarStorage } from '@core/storage/avatar-storage';
import { UserAvatar } from '@_shared/ui-widgets/user-avatar/user-avatar';

const THUMBNAIL_SIZE = 256;
const THUMBNAIL_QUALITY = 0.85;

@Component({
  selector: 'vel-change-thumbnail-dialog',
  imports: [
    HlmButtonImports,
    HlmDialogImports,
    HlmSkeletonImports,
    UserAvatar,
  ],
  templateUrl: './change-thumbnail-dialog.html',
  styleUrl: './change-thumbnail-dialog.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChangeThumbnailDialog {
  private readonly userMutationService = inject(UserMutation);
  private readonly currentUserQuery = inject(CurrentUserQuery);
  private readonly avatarStorage = inject(AvatarStorage);

  private readonly dialog = viewChild.required(HlmDialog);
  private readonly fileInput =
    viewChild.required<ElementRef<HTMLInputElement>>('fileInput');

  readonly meQuery = injectQuery(() => ({
    ...this.currentUserQuery.getMe(),
  }));
  readonly me = this.meQuery.data;

  // undefined = no change, null = explicit remove, string = new image (data URL
  // used for the live preview; the matching blob to upload is held separately).
  readonly pendingThumbnail = signal<string | null | undefined>(undefined);
  readonly pendingBlob = signal<Blob | null>(null);
  readonly error = signal<string | null>(null);
  readonly isProcessing = signal(false);
  readonly isSaving = signal(false);

  readonly previewUser = computed(() => {
    const me = this.me();
    if (!me) return null;

    return {
      ...me,
      thumbnail:
        this.pendingThumbnail() === undefined
          ? me.thumbnail
          : this.pendingThumbnail(),
    };
  });

  readonly canRemove = computed(
    () => (this.previewUser()?.thumbnail ?? null) !== null,
  );
  readonly hasChanges = computed(() => this.pendingThumbnail() !== undefined);

  readonly mutation = injectMutation(() => ({
    ...this.userMutationService.updateThumbnail(),
  }));

  open() {
    this.pendingThumbnail.set(undefined);
    this.pendingBlob.set(null);
    this.error.set(null);
    this.dialog().open();
  }

  close() {
    this.dialog().close(undefined, 0);
  }

  chooseFile() {
    this.fileInput().nativeElement.click();
  }

  removeThumbnail() {
    this.pendingThumbnail.set(null);
    this.pendingBlob.set(null);
  }

  async onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      this.error.set('Please choose an image file.');
      return;
    }

    this.error.set(null);
    this.isProcessing.set(true);

    try {
      const { dataUrl, blob } = await this.resizeToSquare(file);
      this.pendingThumbnail.set(dataUrl);
      this.pendingBlob.set(blob);
    } catch {
      this.error.set('Could not read that image. Please try another file.');
    } finally {
      this.isProcessing.set(false);
    }
  }

  async save() {
    if (!this.hasChanges() || this.isSaving() || this.mutation.isPending()) return;

    this.isSaving.set(true);
    this.error.set(null);

    try {
      let thumbnail: string | null;
      if (this.pendingThumbnail() === null) {
        // Explicit remove: drop the stored object (best-effort) and clear it.
        await this.avatarStorage.remove();
        thumbnail = null;
      } else {
        thumbnail = await this.avatarStorage.upload(this.pendingBlob()!);
      }

      this.mutation.mutate({ thumbnail }, { onSuccess: () => this.close() });
    } catch {
      this.error.set('Could not upload the image. Please try again.');
    } finally {
      this.isSaving.set(false);
    }
  }

  private resizeToSquare(
    file: File,
  ): Promise<{ dataUrl: string; blob: Blob }> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(reader.error);
      reader.onload = () => {
        const image = new Image();
        image.onerror = () => reject(new Error('Invalid image'));
        image.onload = () => {
          const side = Math.min(image.width, image.height);
          const sx = (image.width - side) / 2;
          const sy = (image.height - side) / 2;

          const canvas = document.createElement('canvas');
          canvas.width = THUMBNAIL_SIZE;
          canvas.height = THUMBNAIL_SIZE;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Canvas not supported'));
            return;
          }

          ctx.drawImage(
            image,
            sx,
            sy,
            side,
            side,
            0,
            0,
            THUMBNAIL_SIZE,
            THUMBNAIL_SIZE,
          );

          // Data URL drives the live preview; the blob is what gets uploaded.
          const dataUrl = canvas.toDataURL('image/jpeg', THUMBNAIL_QUALITY);
          canvas.toBlob(
            (blob) =>
              blob
                ? resolve({ dataUrl, blob })
                : reject(new Error('Could not encode image')),
            'image/jpeg',
            THUMBNAIL_QUALITY,
          );
        };
        image.src = reader.result as string;
      };
      reader.readAsDataURL(file);
    });
  }
}
