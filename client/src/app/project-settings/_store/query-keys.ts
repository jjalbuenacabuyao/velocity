import { computed, Injectable, signal } from '@angular/core';

@Injectable({
  providedIn: 'root',
})
export class QueryKeys {
  private readonly _plQueryKey = signal<(string | number)[]>([]);
  readonly plQueryKey = computed(() => this._plQueryKey());

  setPlQueryKey(key: (string | number)[]) {
    this._plQueryKey.set(key);
  }
}
