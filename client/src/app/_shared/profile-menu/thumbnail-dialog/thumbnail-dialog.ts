import { ChangeDetectionStrategy, Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';

export interface ThumbnailDialogData {
  thumbnail?: string;
}

@Component({
  selector: 'vel-thumbnail-dialog',
  imports: [MatDialogModule, MatButtonModule, MatIconModule],
  templateUrl: './thumbnail-dialog.html',
  styleUrl: './thumbnail-dialog.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ThumbnailDialog {
  private readonly dialogRef = inject<MatDialogRef<ThumbnailDialog, string>>(MatDialogRef, {
    optional: true,
  });
  private readonly data = inject<ThumbnailDialogData>(MAT_DIALOG_DATA, { optional: true });

  protected readonly fileInput = viewChild<ElementRef<HTMLInputElement>>('fileInput');
  protected readonly preview = signal(this.data?.thumbnail ?? '');
  protected readonly fileName = signal('');
  protected readonly errorMessage = signal('');

  protected openFilePicker() {
    this.fileInput()?.nativeElement.click();
  }

  protected async onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    if (!file) return;

    if (!file.type.startsWith('image/')) {
      this.errorMessage.set('Please choose an image file.');
      input.value = '';
      return;
    }

    const result = await this.readFileAsDataUrl(file);
    this.preview.set(result);
    this.fileName.set(file.name);
    this.errorMessage.set('');
  }

  protected save() {
    if (!this.preview()) return;

    this.dialogRef?.close(this.preview());
  }

  private readFileAsDataUrl(file: File) {
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
  }
}
