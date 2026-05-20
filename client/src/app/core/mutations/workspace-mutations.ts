import { inject, Injectable } from '@angular/core';
import { WorkspaceQueries } from '@core/queries';
import { WorkspaceRepo } from '@core/services';
import { WorkspaceStore } from '@core/store';
import { MinimalWorkspace, UpdateWorkspaceDefaultsRequest, User, Workspace } from '@core/types';
import { mutationOptions, QueryClient } from '@tanstack/angular-query-experimental';

@Injectable({
  providedIn: 'root',
})
export class WorkspaceMutations {
  private readonly workspaceRepo = inject(WorkspaceRepo);
  private readonly workspaceQueries = inject(WorkspaceQueries);
  private readonly workspaceStore = inject(WorkspaceStore);
  private readonly queryClient = inject(QueryClient);

  create() {
    return mutationOptions({
      mutationKey: ['workspaces', 'create'],
      mutationFn: (req: { name: string; description: string; members: number[] }) =>
        this.workspaceRepo.createWorkspace(req.name, req.description, req.members),
      onSuccess: (workspace) => this.appendWorkspace(workspace),
    });
  }

  addMember(workspaceId: number) {
    return mutationOptions({
      mutationKey: ['workspaces', 'members', 'add', workspaceId],
      mutationFn: (memberId: number) =>
        this.workspaceRepo.addWorkspaceMember(workspaceId, memberId),
      onSuccess: (member) => this.appendWorkspaceMember(workspaceId, member),
      onSettled: () =>
        this.queryClient.invalidateQueries({
          queryKey: this.workspaceQueries.keys.membersByWorkspaceId(workspaceId),
        }),
    });
  }

  updateDefaults(workspaceId: number) {
    return mutationOptions({
      mutationKey: ['workspaces', 'defaults', workspaceId],
      mutationFn: (req: UpdateWorkspaceDefaultsRequest) =>
        this.workspaceRepo.updateWorkspaceDefaults(workspaceId, req),
      onSuccess: (workspaceDefaults) => {
        this.workspaceStore.updateWorkspaceDefaults(workspaceDefaults);

        this.queryClient.setQueryData<Workspace>(
          this.workspaceQueries.keys.byId(workspaceId),
          (currentWorkspace) =>
            currentWorkspace
              ? {
                  ...currentWorkspace,
                  defaultStatusId: workspaceDefaults.defaultStatusId,
                  defaultPriorityLevelId: workspaceDefaults.defaultPriorityLevelId,
                }
              : currentWorkspace,
        );

        this.queryClient.setQueryData<MinimalWorkspace[]>(
          this.workspaceQueries.keys.mine,
          (current = []) =>
            current.map((workspace) =>
              workspace.id === workspaceId ? { ...workspace, ...workspaceDefaults } : workspace,
            ),
        );
      },
    });
  }

  private appendWorkspace(workspace: MinimalWorkspace) {
    this.queryClient.setQueryData<MinimalWorkspace[]>(
      this.workspaceQueries.keys.mine,
      (current = []) => [...current, workspace],
    );
  }

  private appendWorkspaceMember(workspaceId: number, member: User) {
    this.queryClient.setQueryData<User[]>(
      this.workspaceQueries.keys.membersByWorkspaceId(workspaceId),
      (current = []) => {
        if (current.some((existingMember) => existingMember.id === member.id)) return current;
        return [...current, member];
      },
    );
  }
}
