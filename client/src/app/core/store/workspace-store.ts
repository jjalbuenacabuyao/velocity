import { patchState, signalStore, withMethods, withState } from "@ngrx/signals";
import { Workspace } from "../types"

type WorkspaceState = {
  workspace: Workspace | null;
  isLoading: boolean;
}

const initialState: WorkspaceState = {
  workspace: null,
  isLoading: false
}

export const WorkspaceStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withMethods((store) => ({
    updateWorkspace(workspace: Workspace) {
      patchState(store, () => ({
        workspace: workspace,
      }))
    },
    updateIsLoading(isLoading: boolean) {
      patchState(store, () => ({
        isLoading: isLoading,
      }))
    },
    clearWorkspace() {
      patchState(store, () => ({
        workspace: null,
      }))
    },
    getWorkspaceProjectById(projectId: number) {
      if (store.isLoading() || !store.workspace()) return undefined;
      return store.workspace()!.projects.find(p => p.id == projectId);
    }
  }))
)
