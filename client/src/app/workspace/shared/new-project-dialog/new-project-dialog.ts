import { Component, effect, signal } from '@angular/core';
import { form, FormField, readonly, required } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

@Component({
  selector: 'vel-new-project-dialog',
  imports: [MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, FormField],
  templateUrl: './new-project-dialog.html',
  styleUrl: './new-project-dialog.css',
})
export class NewProjectDialog {
  private projectModel = signal({
    name: '',
    code: '',
    description: '',
  });

  protected newProjectForm = form(this.projectModel, (schemaPath) => {
    required(schemaPath.name);
    readonly(schemaPath.code);
  });

  private syncCodeValue = effect(() => {
    const projectName = this.projectModel().name ?? '';
    const code = projectName.replace(/\s+/g, '').slice(0, 4).toUpperCase();

    if (code && this.projectModel().code !== code) {
      this.projectModel.update((prev) => ({
        ...prev,
        code,
      }));
    }
  });
}
