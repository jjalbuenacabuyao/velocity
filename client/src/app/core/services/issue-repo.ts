import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { apiUrl } from '@core/config/app-config';
import { lastValueFrom } from 'rxjs';
import { CreateIssueRequest, MinimalIssue, UpdateIssueRequest } from '../types';

@Injectable({
  providedIn: 'root',
})
export class IssueRepo {
  private readonly http = inject(HttpClient);

  getIssues(params: { projectId?: number; teamId?: number }) {
    return lastValueFrom(
      this.http.get<MinimalIssue[]>(apiUrl('/api/issues'), {
        params: {
          ...params,
        },
      }),
    );
  }

  createIssue(request: CreateIssueRequest) {
    return lastValueFrom(this.http.post<MinimalIssue>(apiUrl('/api/issues'), request));
  }

  updateIssue(issueId: number, request: UpdateIssueRequest) {
    return lastValueFrom(this.http.put<MinimalIssue>(apiUrl(`/api/issues/${issueId}`), request));
  }

  deleteIssue(issueId: number, teamId: number) {
    return lastValueFrom(
      this.http.delete<void>(apiUrl(`/api/issues/${issueId}`), {
        params: {
          teamId,
        },
      }),
    );
  }
}
