import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';

export interface EditLinkDialogData {
  text?: string;
  url?: string;
}

export interface EditLinkDialogResult {
  text: string;
  url: string;
}

@Component({
  selector: 'vel-edit-link-dialog',
  imports: [MatDialogModule, MatFormFieldModule, MatInputModule, MatButtonModule, MatIconModule],
  templateUrl: './edit-link-dialog.html',
  styleUrl: './edit-link-dialog.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EditLinkDialog {
  private readonly dialogRef = inject<MatDialogRef<EditLinkDialog, EditLinkDialogResult>>(
    MatDialogRef,
    { optional: true },
  );
  private readonly data = inject<EditLinkDialogData>(MAT_DIALOG_DATA, { optional: true });

  protected readonly text = signal(this.data?.text ?? '');
  protected readonly url = signal(this.stripProtocol(this.data?.url ?? ''));

  protected updateText(value: string) {
    this.text.set(value);
  }

  protected updateUrl(value: string) {
    this.url.set(this.stripProtocol(value));
  }

  protected save() {
    const text = this.text().trim();
    const inputUrl = this.stripProtocol(this.url()).trim();
    if (!inputUrl) return;

    this.dialogRef?.close({ text, url: `https://${inputUrl}` });
  }

  private stripProtocol(value: string) {
    return value.replace(/^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//, '').replace(/^\/+/, '');
  }
}
