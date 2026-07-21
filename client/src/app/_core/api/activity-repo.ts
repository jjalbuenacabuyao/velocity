import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import { Activity } from '@_shared/types';

@Service()
export class ActivityRepo {
  private http = inject(HttpClient);

  getIssueActivities(workspaceId: string, issueId: string) {
    return lastValueFrom(
      this.http.get<Activity[]>(
        `/api/workspaces/${workspaceId}/issues/${issueId}/activities`,
      ),
    );
  }
}
