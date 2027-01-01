import { inject, Service } from '@angular/core';
import { ProjectRepo } from '@core/api/project-repo';
import { mutationOptions } from '@tanstack/angular-query';
import { CreateProjectRequest, Project, UpdateProjectRequest } from '@_shared/types';
import { ProjectQuery } from '@core/queries';
import { invalidateFavorites } from '@core/queries/favorite-query';
import { invalidateMilestones } from '@core/queries/milestone-query';
import { invalidateRoadmap } from '@core/queries/roadmap-query';
import { TrashMutation } from './trash-mutation';
import { toast } from '@spartan-ng/brain/sonner';
import { apiErrorMessage } from '@_shared/utils';

@Service()
export class ProjectMutation {
  private readonly trash = inject(TrashMutation);
  private projectRepo = inject(ProjectRepo);
  private projectQuery = inject(ProjectQuery);

  readonly keys = {
    create: ['project', 'create'],
    update: (projectId: string) => ['project', 'update', projectId],
    delete: (projectId: string) => ['project', 'delete', projectId],
  };

  create(workspaceId: string) {
    return mutationOptions({
      mutationKey: this.keys.create,
      mutationFn: (req: CreateProjectRequest) =>
        this.projectRepo.createProject(workspaceId, req),
      onMutate: (vars, context) => {
        const workspaceProjectsKey = this.getWorkspaceProjectsQueryKey(workspaceId);
        const prev = context.client.getQueryData(workspaceProjectsKey);

        return { prev };
      },
      onSuccess: (data, vars, onMutationResult, context) => {
        const workspaceProjectsKey = this.getWorkspaceProjectsQueryKey(workspaceId);

        context.client.setQueryData(
          workspaceProjectsKey,
          (old: Project[] = []) => [...old, data],
        );
      },
      onError: (error, vars, onMutationResult, context) => {
        toast.error(apiErrorMessage(error));
        context.client.setQueryData(
          this.getWorkspaceProjectsQueryKey(workspaceId),
          onMutationResult?.prev,
        );
      },
      onSettled: (data, error, vars, onMutateResult, context) => {
        context.client.invalidateQueries({
          queryKey: this.getWorkspaceProjectsQueryKey(workspaceId),
        });
        invalidateRoadmap(context.client);
      },
    });
  }

  update(workspaceId: string, projectId: string) {
    return mutationOptions({
      mutationKey: this.keys.update(projectId),
      mutationFn: (req: UpdateProjectRequest) =>
        this.projectRepo.updateProject(workspaceId, projectId, req),
      onMutate: (vars, context) => {
        const workspaceProjectsKey = this.getWorkspaceProjectsQueryKey(workspaceId);
        const projectKey = this.getProjectQueryKey(workspaceId, projectId);
        const prev = context.client.getQueryData(workspaceProjectsKey);
        const prevProject = context.client.getQueryData(projectKey);

        context.client.setQueryData(
          workspaceProjectsKey,
          (old: Project[] = []) => {
            const updated = old.map((p) => {
              if (p.id !== projectId) return p;

              return {
                ...p,
                ...vars,
              };
            });
            return updated;
          },
        );

        context.client.setQueryData(projectKey, (old?: Project) =>
          old ? { ...old, ...vars } : old,
        );

        return { prev, prevProject };
      },
      onSuccess: (data, vars, onMutateResult, context) => {
        context.client.setQueryData(
          this.getProjectQueryKey(workspaceId, projectId),
          data,
        );
      },
      onError: (error, vars, onMutateResult, context) => {
        toast.error(apiErrorMessage(error));
        context.client.setQueryData(
          this.getWorkspaceProjectsQueryKey(workspaceId),
          onMutateResult?.prev,
        );
        context.client.setQueryData(
          this.getProjectQueryKey(workspaceId, projectId),
          onMutateResult?.prevProject,
        );
      },
      onSettled: (data, error, vars, onMutateResult, context) => {
        context.client.invalidateQueries({
          queryKey: this.getWorkspaceProjectsQueryKey(workspaceId),
        });
        invalidateRoadmap(context.client);
        if (vars.name !== undefined) {
          invalidateFavorites(context.client, workspaceId);
        }
        if (vars.teamId) {
          // Moving a project takes its issues out of it.
          context.client.invalidateQueries({ queryKey: ['issue'] });
        }
      },
    });
  }

  delete(workspaceId: string, projectId: string) {
    return mutationOptions({
      mutationKey: this.keys.delete(projectId),
      mutationFn: () => this.projectRepo.deleteProject(workspaceId, projectId),
      onSuccess: () => this.trash.announce(workspaceId, 'project', projectId),
      onMutate: (vars, context) => {
        const workspaceProjectsKey = this.getWorkspaceProjectsQueryKey(workspaceId);
        const prev = context.client.getQueryData(workspaceProjectsKey);

        context.client.setQueryData(
          workspaceProjectsKey,
          (old: Project[] = []) => old.filter((p) => p.id !== projectId),
        );

        return { prev };
      },
      onError: (error, vars, onMutateResult, context) => {
        toast.error(apiErrorMessage(error));
        context.client.setQueryData(
          this.getWorkspaceProjectsQueryKey(workspaceId),
          onMutateResult?.prev,
        );
      },
      onSettled: (data, error, vars, onMutateResult, context) => {
        context.client.invalidateQueries({
          queryKey: this.getWorkspaceProjectsQueryKey(workspaceId),
        });
        invalidateMilestones(context.client, workspaceId);
        context.client.invalidateQueries({ queryKey: ['issue'] });
        invalidateFavorites(context.client, workspaceId);
      },
    });
  }

  private getWorkspaceProjectsQueryKey(workspaceId: string) {
    return this.projectQuery.keys.workspaceProjects(workspaceId);
  }

  private getProjectQueryKey(workspaceId: string, projectId: string) {
    return this.projectQuery.keys.project(workspaceId, projectId);
  }
}
