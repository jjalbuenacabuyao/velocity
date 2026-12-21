import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import { Activity, Thread } from '@_shared/types';
import { threadUrl } from './thread-url';

@Service()
export class ActivityRepo {
  private http = inject(HttpClient);

  getActivities(workspaceId: string, thread: Thread) {
    return lastValueFrom(
      this.http.get<Activity[]>(`${threadUrl(workspaceId, thread)}/activities`),
    );
  }
}
