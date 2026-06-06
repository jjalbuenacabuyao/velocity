import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import { Status } from '../types';

@Service()
export class StatusRepo {
  private http = inject(HttpClient);

  getWorkspaceStatuses(workspaceId: string) {
    return lastValueFrom(this.http.get<Status[]>(`/api/workspaces/${workspaceId}/statuses`));
  }
}
