import { computed, Injectable, signal } from '@angular/core';

@Injectable({
  providedIn: 'root',
})
export class QueryKeys {
  private readonly _issuesQueryKey = signal<(string | number)[]>([]);
  readonly issuesQueryKey = computed(() => this._issuesQueryKey());

  setIssuesQueryKey(key: (string | number)[]) {
    this._issuesQueryKey.set(key);
  }
}
