import { inject, Injectable } from '@angular/core';
import { WorkspaceQueries } from '@core/queries';
import { ProjectRepo } from '@core/services';
import { CreateProjectRequest, Workspace } from '@core/types';
import { mutationOptions, QueryClient } from '@tanstack/angular-query-experimental';

@Injectable({
  providedIn: 'root',
})
export class ProjectMutations {
  private readonly projectRepo = inject(ProjectRepo);
  private readonly workspaceQueries = inject(WorkspaceQueries);
  private readonly queryClient = inject(QueryClient);

  create(workspaceId: number) {
    return mutationOptions({
      mutationKey: ['projects', 'create', workspaceId],
      mutationFn: (req: CreateProjectRequest) => this.projectRepo.createProject(req),
      onSuccess: (project) => {
        this.queryClient.setQueryData<Workspace>(
          this.workspaceQueries.keys.byId(workspaceId),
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
}
