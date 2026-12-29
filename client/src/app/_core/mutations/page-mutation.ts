import { inject, Service } from '@angular/core';
import { PageRepo } from '@core/api/page-repo';
import { mutationOptions } from '@tanstack/angular-query';
import {
  CreatePageRequest,
  Page,
  PageSummary,
  UpdatePageRequest,
} from '@_shared/types';
import { PageQuery } from '@core/queries';
import { invalidateFavorites } from '@core/queries/favorite-query';

@Service()
export class PageMutation {
  private pageRepo = inject(PageRepo);
  private pageQuery = inject(PageQuery);

  readonly keys = {
    create: ['page', 'create'],
    update: (pageId: string) => ['page', 'update', pageId],
    delete: (pageId: string) => ['page', 'delete', pageId],
  };

  create(workspaceId: string, teamId: string | null) {
    return mutationOptions({
      mutationKey: this.keys.create,
      mutationFn: (req: CreatePageRequest) =>
        teamId === null
          ? this.pageRepo.createWorkspacePage(workspaceId, req)
          : this.pageRepo.createTeamPage(workspaceId, teamId, req),
      onSuccess: (data, vars, onMutateResult, context) => {
        context.client.setQueryData(
          this.pageQuery.keys.page(workspaceId, data.id),
          data,
        );

        context.client.setQueryData(
          this.listKey(workspaceId, teamId),
          (old: PageSummary[] = []) => [this.toSummary(data), ...old],
        );
      },
      onSettled: (data, error, vars, onMutateResult, context) => {
        context.client.invalidateQueries({
          queryKey: this.listKey(workspaceId, teamId),
        });
      },
    });
  }

  update(workspaceId: string, pageId: string, teamId: string | null) {
    return mutationOptions({
      mutationKey: this.keys.update(pageId),
      mutationFn: (req: UpdatePageRequest) =>
        this.pageRepo.updatePage(workspaceId, pageId, req),
      onMutate: (vars, context) => {
        const listKey = this.listKey(workspaceId, teamId);
        const pageKey = this.pageQuery.keys.page(workspaceId, pageId);
        const prevList = context.client.getQueryData(listKey);
        const prevPage = context.client.getQueryData(pageKey);

        context.client.setQueryData(pageKey, (old?: Page) =>
          old ? { ...old, ...vars } : old,
        );

        // Only the title is visible in the list; content edits leave it alone.
        if (vars.title !== undefined) {
          context.client.setQueryData(listKey, (old: PageSummary[] = []) =>
            old.map((page) =>
              page.id === pageId ? { ...page, title: vars.title! } : page,
            ),
          );
        }

        return { prevList, prevPage };
      },
      onSuccess: (data, vars, onMutateResult, context) => {
        context.client.setQueryData(
          this.pageQuery.keys.page(workspaceId, pageId),
          data,
        );
      },
      onError: (error, vars, onMutateResult, context) => {
        context.client.setQueryData(
          this.listKey(workspaceId, teamId),
          onMutateResult?.prevList,
        );
        context.client.setQueryData(
          this.pageQuery.keys.page(workspaceId, pageId),
          onMutateResult?.prevPage,
        );
      },
      onSettled: (data, error, vars, onMutateResult, context) => {
        context.client.invalidateQueries({
          queryKey: this.listKey(workspaceId, teamId),
        });
        if (vars.title !== undefined) {
          invalidateFavorites(context.client, workspaceId);
        }
      },
    });
  }

  delete(workspaceId: string, pageId: string, teamId: string | null) {
    return mutationOptions({
      mutationKey: this.keys.delete(pageId),
      mutationFn: () => this.pageRepo.deletePage(workspaceId, pageId),
      onMutate: (vars, context) => {
        const listKey = this.listKey(workspaceId, teamId);
        const prevList = context.client.getQueryData(listKey);

        context.client.setQueryData(listKey, (old: PageSummary[] = []) =>
          old.filter((page) => page.id !== pageId),
        );

        return { prevList };
      },
      onSuccess: (data, vars, onMutateResult, context) => {
        context.client.removeQueries({
          queryKey: this.pageQuery.keys.page(workspaceId, pageId),
        });
      },
      onError: (error, vars, onMutateResult, context) => {
        context.client.setQueryData(
          this.listKey(workspaceId, teamId),
          onMutateResult?.prevList,
        );
      },
      onSettled: (data, error, vars, onMutateResult, context) => {
        context.client.invalidateQueries({
          queryKey: this.listKey(workspaceId, teamId),
        });
        invalidateFavorites(context.client, workspaceId);
      },
    });
  }

  private listKey(workspaceId: string, teamId: string | null) {
    return teamId === null
      ? this.pageQuery.keys.workspacePages(workspaceId)
      : this.pageQuery.keys.teamPages(workspaceId, teamId);
  }

  private toSummary(page: Page): PageSummary {
    const { content, workspaceId, ...summary } = page;
    return summary;
  }
}
