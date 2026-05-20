import { patchState, signalStore, withMethods, withState } from '@ngrx/signals';
import { MinimalProject, MinimalWorkspace, Team, Workspace } from '../types';

type WorkspaceState = {
  workspace: Workspace | null;
  teams: Team[];
  isLoading: boolean;
};

const initialState: WorkspaceState = {
  workspace: null,
  teams: [],
  isLoading: false,
};

export const WorkspaceStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withMethods((store) => ({
    updateWorkspace(workspace: Workspace) {
      patchState(store, () => ({
        workspace: workspace,
      }));
    },
    updateWorkspaceTeams(teams: Team[]) {
      patchState(store, () => ({
        teams: teams,
      }));
    },
    updateWorkspaceProject(project: MinimalProject) {
      patchState(store, (state) => ({
        workspace: state.workspace
          ? {
              ...state.workspace,
              projects: state.workspace.projects.map((currentProject) =>
                currentProject.id === project.id ? project : currentProject,
              ),
            }
          : null,
      }));
    },
    updateWorkspaceDefaults(workspaceDefaults: MinimalWorkspace) {
      patchState(store, (state) => ({
        workspace: state.workspace
          ? {
              ...state.workspace,
              defaultStatusId: workspaceDefaults.defaultStatusId,
              defaultPriorityLevelId: workspaceDefaults.defaultPriorityLevelId,
            }
          : null,
      }));
    },
    updateIsLoading(isLoading: boolean) {
      patchState(store, () => ({
        isLoading: isLoading,
      }));
    },
    clearWorkspace() {
      patchState(store, () => ({
        workspace: null,
        teams: [],
      }));
    },
    getWorkspaceProjectById(projectId: number) {
      if (store.isLoading() || !store.workspace()) return undefined;
      return store.workspace()!.projects.find((p) => p.id == projectId);
    },
    getWorkspaceTeamById(teamId: number) {
      if (store.isLoading()) return undefined;
      return store.teams().find((t) => t.id == teamId);
    },
  })),
);
