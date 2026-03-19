/* eslint-disable @typescript-eslint/no-explicit-any */
import { computed, Injectable, signal } from '@angular/core';

@Injectable({
  providedIn: 'root',
})
export class QueryKeys {
  private readonly _workLogQueryKey = signal<any[]>([]);
  readonly workLogQueryKey = computed(() => this._workLogQueryKey());

  setWorkLogQueryKey(keys: any[]) {
    this._workLogQueryKey.set(keys);
  }
}
