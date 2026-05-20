import { computed, Injectable, signal } from '@angular/core';

@Injectable({
  providedIn: 'root',
})
export class QueryKeys {
  private readonly _plQueryKey = signal<(string | number)[]>([]);
  private readonly _statusQueryKey = signal<(string | number)[]>([]);
  readonly plQueryKey = computed(() => this._plQueryKey());
  readonly statusQueryKey = computed(() => this._statusQueryKey());

  setPlQueryKey(key: (string | number)[]) {
    this._plQueryKey.set(key);
  }

  setStatusQueryKey(key: (string | number)[]) {
    this._statusQueryKey.set(key);
  }
}
