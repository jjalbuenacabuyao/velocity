import { inject, Injectable } from '@angular/core';
import { ProjectQueries } from '@core/queries';
import { ProjectRepo } from '@core/services';
import { WorkspaceStore } from '@core/store';
import { CreateProjectRequest, UpdateProjectDefaultsRequest, Workspace } from '@core/types';
import { mutationOptions, QueryClient } from '@tanstack/angular-query-experimental';

@Injectable({
  providedIn: 'root',
})
export class ProjectMutations {
  private readonly projectRepo = inject(ProjectRepo);
  private readonly projectQueries = inject(ProjectQueries);
  private readonly workspaceStore = inject(WorkspaceStore);
  private readonly queryClient = inject(QueryClient);

  create(workspaceId: number) {
    return mutationOptions({
      mutationKey: ['projects', 'create', workspaceId],
      mutationFn: (req: CreateProjectRequest) => this.projectRepo.createProject(req),
      onSuccess: (project) => {
        this.queryClient.setQueryData<Workspace>(
          this.projectQueries.keys.workspaceById(workspaceId),
          (currentWorkspace) =>
            currentWorkspace
              ? {
                  ...currentWorkspace,
                  projects: [...currentWorkspace.projects, project],
                }
              : currentWorkspace,
        );
      },
    });
  }

  updateDefaults(projectId: number) {
    return mutationOptions({
      mutationKey: ['projects', 'defaults', projectId],
      mutationFn: (req: UpdateProjectDefaultsRequest) =>
        this.projectRepo.updateProjectDefaults(projectId, req),
      onSuccess: (project) => {
        this.workspaceStore.updateWorkspaceProject(project);

        const workspace = this.workspaceStore.workspace();
        if (!workspace) return;

        this.queryClient.setQueryData<Workspace>(
          this.projectQueries.keys.workspaceById(workspace.id),
          (currentWorkspace) =>
            currentWorkspace
              ? {
                  ...currentWorkspace,
                  projects: currentWorkspace.projects.map((currentProject) =>
                    currentProject.id === project.id ? project : currentProject,
                  ),
                }
              : currentWorkspace,
        );
      },
    });
  }
}
