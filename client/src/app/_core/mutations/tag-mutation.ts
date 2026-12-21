import { inject, Service } from '@angular/core';
import { TagRepo } from '@core/api/tag-repo';
import { mutationOptions } from '@tanstack/angular-query';
import { CreateTagRequest, Tag, UpdateTagRequest } from '@_shared/types';
import { TagQuery } from '@core/queries';
import { toast } from '@spartan-ng/brain/sonner';
import { apiErrorMessage } from '@_shared/utils';

@Service()
export class TagMutation {
  private tagRepo = inject(TagRepo);
  private tagQuery = inject(TagQuery);

  readonly keys = {
    create: ['tag', 'create'],
    update: (tagId: string) => ['tag', 'update', tagId],
    delete: (tagId: string) => ['tag', 'delete', tagId],
  };

  create(workspaceId: string) {
    return mutationOptions({
      mutationKey: this.keys.create,
      mutationFn: (req: CreateTagRequest) =>
        this.tagRepo.createTag(workspaceId, req),
      onMutate: (vars, context) => {
        const workspaceTagsKey = this.getWorkspaceTagsQueryKey(workspaceId);
        const prev = context.client.getQueryData(workspaceTagsKey);

        return { prev };
      },
      onSuccess: (data, vars, onMutationResult, context) => {
        const workspaceTagsKey = this.getWorkspaceTagsQueryKey(workspaceId);

        context.client.setQueryData(workspaceTagsKey, (old: Tag[]) => [
          ...old,
          data,
        ]);
      },
      onError: (error, vars, onMutationResult, context) => {
        toast.error(apiErrorMessage(error));
        context.client.setQueryData(
          this.getWorkspaceTagsQueryKey(workspaceId),
          onMutationResult?.prev,
        );
      },
      onSettled: (data, error, vars, onMutateResult, context) => {
        context.client.invalidateQueries({
          queryKey: this.getWorkspaceTagsQueryKey(workspaceId),
        });
      },
    });
  }

  update(workspaceId: string, tagId: string) {
    return mutationOptions({
      mutationKey: this.keys.update(tagId),
      mutationFn: (req: UpdateTagRequest) =>
        this.tagRepo.updateTag(workspaceId, tagId, req),
      onMutate: (vars, context) => {
        const workspaceTagsKey = this.getWorkspaceTagsQueryKey(workspaceId);
        const prev = context.client.getQueryData(workspaceTagsKey);

        context.client.setQueryData(workspaceTagsKey, (old: Tag[]) => {
          const updated = old.map((t) => {
            if (t.id !== tagId) return t;

            return {
              ...t,
              ...vars,
            };
          });
          return updated;
        });

        return { prev };
      },
      onError: (error, vars, onMutateResult, context) => {
        toast.error(apiErrorMessage(error));
        context.client.setQueryData(
          this.getWorkspaceTagsQueryKey(workspaceId),
          onMutateResult?.prev,
        );
      },
      onSettled: (data, error, vars, onMutateResult, context) => {
        context.client.invalidateQueries({
          queryKey: this.getWorkspaceTagsQueryKey(workspaceId),
        });
      },
    });
  }

  delete(workspaceId: string, tagId: string) {
    return mutationOptions({
      mutationKey: this.keys.delete(tagId),
      mutationFn: () => this.tagRepo.deleteTag(workspaceId, tagId),
      onMutate: (vars, context) => {
        const workspaceTagsKey = this.getWorkspaceTagsQueryKey(workspaceId);
        const prev = context.client.getQueryData(workspaceTagsKey);

        context.client.setQueryData(workspaceTagsKey, (old: Tag[]) => {
          return old.filter((t) => t.id !== tagId);
        });

        return { prev };
      },
      onError: (error, vars, onMutateResult, context) => {
        toast.error(apiErrorMessage(error));
        context.client.setQueryData(
          this.getWorkspaceTagsQueryKey(workspaceId),
          onMutateResult?.prev,
        );
      },
      onSettled: (data, error, vars, onMutateResult, context) => {
        context.client.invalidateQueries({
          queryKey: this.getWorkspaceTagsQueryKey(workspaceId),
        });
        context.client.invalidateQueries({ queryKey: ['issue'] });
      },
    });
  }

  private getWorkspaceTagsQueryKey(workspaceId: string) {
    return this.tagQuery.keys.workspaceTags(workspaceId);
  }
}
