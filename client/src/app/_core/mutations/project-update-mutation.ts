import { inject, Service } from '@angular/core';
import { mutationOptions, QueryClient } from '@tanstack/angular-query';
import { toast } from '@spartan-ng/brain/sonner';
import { ProjectUpdateRepo } from '@core/api/project-update-repo';
import { ProjectQuery, ProjectUpdateQuery } from '@core/queries';
import { invalidateRoadmap } from '@core/queries/roadmap-query';
import { SaveProjectUpdateRequest } from '@_shared/types';
import { apiErrorMessage } from '@_shared/utils';

@Service()
export class ProjectUpdateMutation {
  private readonly projectUpdateRepo = inject(ProjectUpdateRepo);
  private readonly projectUpdateQuery = inject(ProjectUpdateQuery);
  private readonly projectQuery = inject(ProjectQuery);

  /** Changes the update with that ID, or else posts one. */
  save(workspaceId: string, projectId: string, updateId?: string) {
    return mutationOptions({
      mutationFn: (req: SaveProjectUpdateRequest) =>
        updateId
          ? this.projectUpdateRepo.updateUpdate(
              workspaceId,
              projectId,
              updateId,
              req,
            )
          : this.projectUpdateRepo.createUpdate(workspaceId, projectId, req),
      onError: (error) => toast.error(apiErrorMessage(error)),
      onSuccess: (_data, _req, _result, context) =>
        this.refetch(context.client, workspaceId, projectId),
    });
  }

  delete(workspaceId: string, projectId: string) {
    return mutationOptions({
      mutationFn: (updateId: string) =>
        this.projectUpdateRepo.deleteUpdate(workspaceId, projectId, updateId),
      onError: (error) => toast.error(apiErrorMessage(error)),
      onSuccess: (_data, _req, _result, context) =>
        this.refetch(context.client, workspaceId, projectId),
    });
  }

  // Every project comes with the health its latest update gave it.
  private refetch(client: QueryClient, workspaceId: string, projectId: string) {
    client.invalidateQueries({
      queryKey: this.projectQuery.keys.workspaceProjects(workspaceId),
    });
    invalidateRoadmap(client);

    return client.invalidateQueries({
      queryKey: this.projectUpdateQuery.keys.projectUpdates(
        workspaceId,
        projectId,
      ),
    });
  }
}
