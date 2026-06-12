import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import { CreateIssueRequest, Issue } from '../types';

@Service()
export class IssueRepo {
  private http = inject(HttpClient);

  getTeamIssues(workspaceId: string, teamId: string) {
    return lastValueFrom(
      this.http.get<Issue[]>(`/api/workspaces/${workspaceId}/teams/${teamId}/issues`),
    );
  }

  createIssue(workspaceId: string, issue: CreateIssueRequest) {
    return lastValueFrom(this.http.post<Issue>(`/api/workspaces/${workspaceId}/issues`, issue));
  }
}
