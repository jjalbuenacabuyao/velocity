import { inject, Service } from '@angular/core';
import { Router } from '@angular/router';
import { mutationOptions, QueryClient } from '@tanstack/angular-query';
import { toast } from '@spartan-ng/brain/sonner';
import { TrashRepo } from '@core/api/trash-repo';
import { TrashQuery } from '@core/queries/trash-query';
import { TrashedItem, TrashListItem, TrashType } from '@_shared/types';
import { apiErrorMessage } from '@_shared/utils';

const UNDO_DURATION = 10_000;

const nouns: Record<TrashType, string> = {
  issue: 'Issue',
  project: 'Project',
  sprint: 'Sprint',
  page: 'Page',
};

@Service()
export class TrashMutation {
  private readonly trashRepo = inject(TrashRepo);
  private readonly trashQuery = inject(TrashQuery);
  private readonly queryClient = inject(QueryClient);
  private readonly router = inject(Router);

  readonly keys = {
    restore: ['trash', 'restore'],
    deleteForever: ['trash', 'delete-forever'],
  };

  /** Says that something went to the trash, and offers to take it back out. */
  announce(workspaceId: string, type: TrashType, id: string) {
    this.refetchTrash(workspaceId);
    toast(`${nouns[type]} moved to the trash`, {
      duration: UNDO_DURATION,
      action: {
        label: 'Undo',
        onClick: () => void this.undo(workspaceId, id),
      },
    });
  }

  restore(workspaceId: string) {
    return mutationOptions({
      mutationKey: this.keys.restore,
      mutationFn: (itemId: string) =>
        this.trashRepo.restore(workspaceId, itemId),
      onSuccess: (item) => this.restored(item),
      onError: (error) => this.failedToRestore(workspaceId, error),
    });
  }

  deleteForever(workspaceId: string) {
    return mutationOptions({
      mutationKey: this.keys.deleteForever,
      mutationFn: (itemId: string) =>
        this.trashRepo.deleteForever(workspaceId, itemId),
      onSuccess: (_data, itemId) => {
        this.queryClient.setQueryData<TrashListItem[]>(
          this.trashQuery.keys.trash(workspaceId),
          (items) => items?.filter((item) => item.id !== itemId),
        );
      },
      onError: (error) => {
        toast.error('Couldn’t delete it', {
          description: apiErrorMessage(error),
        });
      },
      onSettled: () => this.refetchTrash(workspaceId),
    });
  }

  private async undo(workspaceId: string, itemId: string) {
    try {
      this.restored(await this.trashRepo.restore(workspaceId, itemId));
    } catch (error) {
      this.failedToRestore(workspaceId, error);
    }
  }

  private restored(item: TrashedItem) {
    this.queryClient.setQueryData<TrashListItem[]>(
      this.trashQuery.keys.trash(item.workspaceId),
      (items) => items?.filter(({ id }) => id !== item.id),
    );
    // It comes back with its links to issues, sprints, projects and favorites.
    void this.queryClient.invalidateQueries();
    toast.success(`${nouns[item.type]} restored`, {
      action: {
        label: 'Open',
        onClick: () => void this.router.navigate(this.linkTo(item)),
      },
    });
  }

  private failedToRestore(workspaceId: string, error: unknown) {
    toast.error('Couldn’t restore it', {
      description: apiErrorMessage(error),
    });
    this.refetchTrash(workspaceId);
  }

  private refetchTrash(workspaceId: string) {
    void this.queryClient.invalidateQueries({
      queryKey: this.trashQuery.keys.trash(workspaceId),
    });
  }

  private linkTo({ workspaceId, teamId, type, id }: TrashedItem) {
    const team = teamId ? ['teams', teamId] : [];

    switch (type) {
      case 'issue':
        return ['/workspaces', workspaceId, ...team, 'issues', id];
      case 'sprint':
        return ['/workspaces', workspaceId, ...team, 'sprints', id];
      case 'page':
        return ['/workspaces', workspaceId, ...team, 'pages', id];
      case 'project':
        return ['/workspaces', workspaceId, 'projects', id];
    }
  }
}
