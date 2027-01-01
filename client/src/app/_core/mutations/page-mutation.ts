import { HttpErrorResponse } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { PageRepo } from '@core/api/page-repo';
import { mutationOptions, QueryClient } from '@tanstack/angular-query';
import { TrashMutation } from './trash-mutation';
import { toast } from '@spartan-ng/brain/sonner';
import {
  CreatePageRequest,
  Page,
  PageEditors,
  PageSummary,
  UpdatePageRequest,
} from '@_shared/types';
import { PageQuery } from '@core/queries';
import { invalidateFavorites } from '@core/queries/favorite-query';
import { apiErrorMessage } from '@_shared/utils/api-error';

@Service()
export class PageMutation {
  private readonly trash = inject(TrashMutation);
  private pageRepo = inject(PageRepo);
  private pageQuery = inject(PageQuery);

  readonly keys = {
    create: ['page', 'create'],
    update: (pageId: string) => ['page', 'update', pageId],
    updateEditors: (pageId: string) => ['page', 'update-editors', pageId],
    restore: (pageId: string) => ['page', 'restore', pageId],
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

        // Someone has since made the page its creator's alone to edit.
        if (error instanceof HttpErrorResponse && error.status === 403) {
          context.client.invalidateQueries({
            queryKey: this.pageQuery.keys.page(workspaceId, pageId),
          });
        }
      },
      onSettled: (data, error, vars, onMutateResult, context) => {
        context.client.invalidateQueries({
          queryKey: this.listKey(workspaceId, teamId),
        });
        context.client.invalidateQueries({
          queryKey: this.pageQuery.keys.pageVersions(workspaceId, pageId),
        });
        if (vars.title !== undefined) {
          invalidateFavorites(context.client, workspaceId);
        }
      },
    });
  }

  updateEditors(workspaceId: string, pageId: string, teamId: string | null) {
    return mutationOptions({
      mutationKey: this.keys.updateEditors(pageId),
      mutationFn: (editableBy: PageEditors) =>
        this.pageRepo.updatePageEditors(workspaceId, pageId, editableBy),
      onMutate: (editableBy, context) => {
        const pageKey = this.pageQuery.keys.page(workspaceId, pageId);
        const previous = context.client.getQueryData<Page>(pageKey)?.editableBy;
        this.setEditors(context.client, pageKey, editableBy);

        return { previous };
      },
      onError: (error, editableBy, onMutateResult, context) => {
        if (onMutateResult?.previous) {
          this.setEditors(
            context.client,
            this.pageQuery.keys.page(workspaceId, pageId),
            onMutateResult.previous,
          );
        }
        toast.error(apiErrorMessage(error));
      },
      onSettled: (data, error, editableBy, onMutateResult, context) => {
        context.client.invalidateQueries({
          queryKey: this.listKey(workspaceId, teamId),
        });
      },
    });
  }

  restore(workspaceId: string, pageId: string, teamId: string | null) {
    return mutationOptions({
      mutationKey: this.keys.restore(pageId),
      mutationFn: (versionId: string) =>
        this.pageRepo.restorePageVersion(workspaceId, pageId, versionId),
      onSuccess: (data, versionId, onMutateResult, context) => {
        context.client.setQueryData(
          this.pageQuery.keys.page(workspaceId, pageId),
          data,
        );
      },
      onError: (error) => {
        toast.error(apiErrorMessage(error));
      },
      onSettled: (data, error, versionId, onMutateResult, context) => {
        context.client.invalidateQueries({
          queryKey: this.listKey(workspaceId, teamId),
        });
        context.client.invalidateQueries({
          queryKey: this.pageQuery.keys.pageVersions(workspaceId, pageId),
        });
        invalidateFavorites(context.client, workspaceId);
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
        this.trash.announce(workspaceId, 'page', pageId);
        context.client.removeQueries({
          queryKey: this.pageQuery.keys.page(workspaceId, pageId),
        });
        context.client.removeQueries({
          queryKey: this.pageQuery.keys.pageVersions(workspaceId, pageId),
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

  private setEditors(
    client: QueryClient,
    pageKey: readonly string[],
    editableBy: PageEditors,
  ) {
    client.setQueryData<Page>(pageKey, (old) => old && { ...old, editableBy });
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
