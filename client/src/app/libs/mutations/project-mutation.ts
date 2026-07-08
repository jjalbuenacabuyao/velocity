import { inject, Service } from '@angular/core';
import { ProjectRepo } from '../api/project-repo';
import { mutationOptions } from '@tanstack/angular-query-experimental';
import { CreateProjectRequest, Project, UpdateProjectRequest } from '../types';
import { ProjectQuery } from '../queries';

@Service()
export class ProjectMutation {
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
        context.client.setQueryData(
          this.getWorkspaceProjectsQueryKey(workspaceId),
          onMutationResult?.prev,
        );
      },
      onSettled: (data, error, vars, onMutateResult, context) => {
        context.client.invalidateQueries({
          queryKey: this.getWorkspaceProjectsQueryKey(workspaceId),
        });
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
        const prev = context.client.getQueryData(workspaceProjectsKey);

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

        return { prev };
      },
      onError: (error, vars, onMutateResult, context) => {
        context.client.setQueryData(
          this.getWorkspaceProjectsQueryKey(workspaceId),
          onMutateResult?.prev,
        );
      },
      onSettled: (data, error, vars, onMutateResult, context) => {
        context.client.invalidateQueries({
          queryKey: this.getWorkspaceProjectsQueryKey(workspaceId),
        });
      },
    });
  }

  delete(workspaceId: string, projectId: string) {
    return mutationOptions({
      mutationKey: this.keys.delete(projectId),
      mutationFn: () => this.projectRepo.deleteProject(workspaceId, projectId),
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
        context.client.setQueryData(
          this.getWorkspaceProjectsQueryKey(workspaceId),
          onMutateResult?.prev,
        );
      },
      onSettled: (data, error, vars, onMutateResult, context) => {
        context.client.invalidateQueries({
          queryKey: this.getWorkspaceProjectsQueryKey(workspaceId),
        });
      },
    });
  }

  private getWorkspaceProjectsQueryKey(workspaceId: string) {
    return this.projectQuery.keys.workspaceProjects(workspaceId);
  }
}
