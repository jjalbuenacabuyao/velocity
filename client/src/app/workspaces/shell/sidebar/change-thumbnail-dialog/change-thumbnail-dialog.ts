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
import { UserMutation } from '../../../../libs/mutations';
import { CurrentUserQuery } from '../../../../libs/queries';
import { UserAvatar } from '../../../../libs/ui/user-avatar/user-avatar';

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

  private readonly dialog = viewChild.required(HlmDialog);
  private readonly fileInput =
    viewChild.required<ElementRef<HTMLInputElement>>('fileInput');

  readonly meQuery = injectQuery(() => ({
    ...this.currentUserQuery.getMe(),
  }));
  readonly me = this.meQuery.data;

  // undefined = no change, null = explicit remove, string = new image
  readonly pendingThumbnail = signal<string | null | undefined>(undefined);
  readonly error = signal<string | null>(null);
  readonly isProcessing = signal(false);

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
      const dataUrl = await this.resizeToSquare(file);
      this.pendingThumbnail.set(dataUrl);
    } catch {
      this.error.set('Could not read that image. Please try another file.');
    } finally {
      this.isProcessing.set(false);
    }
  }

  save() {
    if (!this.hasChanges() || this.mutation.isPending()) return;

    this.mutation.mutate(
      { thumbnail: this.pendingThumbnail() ?? null },
      {
        onSuccess: () => this.close(),
      },
    );
  }

  private resizeToSquare(file: File): Promise<string> {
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
          resolve(canvas.toDataURL('image/jpeg', THUMBNAIL_QUALITY));
        };
        image.src = reader.result as string;
      };
      reader.readAsDataURL(file);
    });
  }
}
