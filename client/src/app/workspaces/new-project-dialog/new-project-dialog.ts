import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { form, FormField, readonly, required } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { injectMutation } from '@tanstack/angular-query-experimental';
import { ProjectRepo } from '../../core/services';
import { CreateProjectRequest, Workspace } from '../../core/types';

@Component({
  selector: 'vel-new-project-dialog',
  imports: [MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, FormField],
  templateUrl: './new-project-dialog.html',
  styleUrl: './new-project-dialog.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NewProjectDialog {
  private readonly projectRepo = inject(ProjectRepo);
  private readonly dialogRef = inject(MatDialogRef<NewProjectDialog>);
  private readonly data = inject<{ workspaceId: number }>(MAT_DIALOG_DATA);

  private readonly projectModel = signal({
    name: '',
    code: '',
    description: '',
  });

  protected newProjectForm = form(this.projectModel, (schemaPath) => {
    required(schemaPath.name);
    readonly(schemaPath.code);
  });

  readonly mutation = injectMutation(() => ({
    mutationFn: (request: CreateProjectRequest) => this.projectRepo.createProject(request),
    onSuccess: (data, _variables, _onMutateResult, context) => {
      const queryKey = ['workspace', this.data.workspaceId];

      const previousWorkspace = context.client.getQueryData(queryKey);
      context.client.setQueryData(queryKey, (old: Workspace) => ({
        ...old,
        projects: [...old.projects, data],
      }));
      return { previousWorkspace };
    },
    onSettled: () => this.dialogRef.close(),
  }));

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

  save(event: SubmitEvent) {
    event.preventDefault();

    const model = this.projectModel();
    this.mutation.mutate({
      name: model.name,
      projectCode: model.code,
      description: model.description,
      isPublic: true,
      workspaceId: this.data.workspaceId,
    });
  }
}
