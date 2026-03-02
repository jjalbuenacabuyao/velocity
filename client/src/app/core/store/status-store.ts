import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { Status } from '../types';

type StatusState = {
  statuses: Status[];
  isLoading: boolean;
};

const initialState: StatusState = {
  statuses: [],
  isLoading: false,
};

export const StatusStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withMethods((store) => ({
    updateStatuses(statuses: Status[]) {
      patchState(store, () => ({
        statuses: statuses
      }))
    },
    updateIsLoading(isLoading: boolean) {
      patchState(store, () => ({
        isLoading: isLoading,
      }))
    },
    getStatusById(id: number): Status | undefined {
      if (store.isLoading()) return undefined;
      return store.statuses().find(s => s.id == id);
    }
  }))
)