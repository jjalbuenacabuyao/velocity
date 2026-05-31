import { inject, Injectable } from '@angular/core';
import { CurrentUserRepo } from '../api/current-user-repo';
import { queryOptions } from '@tanstack/angular-query-experimental';
import { STALE_TIME } from '../config';

@Injectable({
  providedIn: 'root',
})
export class CurrentUserQuery {
  private currentUserRepo = inject(CurrentUserRepo);

  readonly keys = {
    me: ['me'],
    myWorkspaces: ['me', 'workspaces'],
  };

  getMe() {
    return queryOptions({
      queryKey: this.keys.me,
      queryFn: () => this.currentUserRepo.getMe(),
      staleTime: STALE_TIME,
    });
  }

  getMyWorkspaces() {
    return queryOptions({
      queryKey: this.keys.myWorkspaces,
      queryFn: () => this.currentUserRepo.getMyWorkspaces(),
      staleTime: STALE_TIME,
    });
  }
}
