import { inject, Injectable } from '@angular/core';
import { StatusTypeRepo } from '../api/status-type-repo';
import { queryOptions } from '@tanstack/angular-query-experimental';
import { STALE_TIME } from '../config';

@Injectable({
  providedIn: 'root',
})
export class StatusTypeQuery {
  private statusTypeRepo = inject(StatusTypeRepo);

  get() {
    return queryOptions({
      queryKey: ['status-types'],
      queryFn: () => this.statusTypeRepo.getStatusTypes(),
      staleTime: STALE_TIME,
    });
  }
}
