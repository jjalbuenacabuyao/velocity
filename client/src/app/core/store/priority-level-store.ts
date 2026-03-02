import { patchState, signalStore, withMethods, withState } from "@ngrx/signals";
import { PriorityLevel } from "../types"

type PriorityLevelState = {
  priorityLevels: PriorityLevel[];
  isLoading: boolean;
}

const initialState: PriorityLevelState = {
  priorityLevels: [],
  isLoading: false,
};

export const PriorityLevelStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withMethods((store) => ({
    updatePriorityLevels(pls: PriorityLevel[]) {
      patchState(store, () => ({
        priorityLevels: pls,
      }));
    },
    updateIsLoading(isLoading: boolean) {
      patchState(store, () => ({
        isLoading: isLoading,
      }));
    },
    getPriorityLevelById(id: number) {
      if (store.isLoading() || !store.priorityLevels()) return undefined;
      return store.priorityLevels().find((pl) => pl.id == id);
    },
  })),
);