import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom, Observable } from 'rxjs';
import {
  CreateIssueRequest,
  Issue,
  IssueListPage,
  IssueSummaryResponse,
  TimeSpent,
  UpdateIssueDependenciesRequest,
  UpdateIssueRequest,
  UpdateIssuesRequest,
} from '@_shared/types';

function toQueryString(params: Record<string, string>): string {
  const entries = Object.entries(params).filter(([, value]) => value !== '');
  if (entries.length === 0) return '';

  return `?${new URLSearchParams(entries).toString()}`;
}

@Service()
export class IssueRepo {
  private http = inject(HttpClient);

  getIssueById(workspaceId: string, issueId: string) {
    return lastValueFrom(
      this.http.get<Issue>(`/api/workspaces/${workspaceId}/issues/${issueId}`),
    );
  }

  getTeamIssues(workspaceId: string, teamId: string) {
    return lastValueFrom(
      this.http.get<Issue[]>(
        `/api/workspaces/${workspaceId}/teams/${teamId}/issues`,
      ),
    );
  }

  getSprintIssues(workspaceId: string, sprintId: string) {
    return lastValueFrom(
      this.http.get<Issue[]>(
        `/api/workspaces/${workspaceId}/sprints/${sprintId}/issues`,
      ),
    );
  }

  getProjectIssues(workspaceId: string, projectId: string) {
    return lastValueFrom(
      this.http.get<Issue[]>(
        `/api/workspaces/${workspaceId}/projects/${projectId}/issues`,
      ),
    );
  }

  getTeamIssuesPage(
    workspaceId: string,
    teamId: string,
    params: Record<string, string>,
    signal?: AbortSignal,
  ) {
    return abortableLastValueFrom(
      this.http.get<IssueListPage>(
        `/api/workspaces/${workspaceId}/teams/${teamId}/issues/list${toQueryString(params)}`,
      ),
      signal,
    );
  }

  getTeamIssuesSummary(
    workspaceId: string,
    teamId: string,
    params: Record<string, string>,
    signal?: AbortSignal,
  ) {
    return abortableLastValueFrom(
      this.http.get<IssueSummaryResponse>(
        `/api/workspaces/${workspaceId}/teams/${teamId}/issues/summary${toQueryString(params)}`,
      ),
      signal,
    );
  }

  getProjectIssuesPage(
    workspaceId: string,
    projectId: string,
    params: Record<string, string>,
  ) {
    return lastValueFrom(
      this.http.get<IssueListPage>(
        `/api/workspaces/${workspaceId}/projects/${projectId}/issues/list${toQueryString(params)}`,
      ),
    );
  }

  getProjectIssuesSummary(
    workspaceId: string,
    projectId: string,
    params: Record<string, string>,
  ) {
    return lastValueFrom(
      this.http.get<IssueSummaryResponse>(
        `/api/workspaces/${workspaceId}/projects/${projectId}/issues/summary${toQueryString(params)}`,
      ),
    );
  }

  getMyIssuesPage(
    workspaceId: string,
    params: Record<string, string>,
    signal?: AbortSignal,
  ) {
    return abortableLastValueFrom(
      this.http.get<IssueListPage>(
        `/api/me/issues/list${toQueryString({ ...params, workspaceId })}`,
      ),
      signal,
    );
  }

  getMyIssuesSummary(
    workspaceId: string,
    params: Record<string, string>,
    signal?: AbortSignal,
  ) {
    return abortableLastValueFrom(
      this.http.get<IssueSummaryResponse>(
        `/api/me/issues/summary${toQueryString({ ...params, workspaceId })}`,
      ),
      signal,
    );
  }

  getSubIssues(workspaceId: string, issueId: string) {
    return lastValueFrom(
      this.http.get<Issue[]>(
        `/api/workspaces/${workspaceId}/issues/${issueId}/sub-issues`,
      ),
    );
  }

  getBlockedByIssues(workspaceId: string, issueId: string) {
    return lastValueFrom(
      this.http.get<Issue[]>(
        `/api/workspaces/${workspaceId}/issues/${issueId}/blocked-by`,
      ),
    );
  }

  getBlockingIssues(workspaceId: string, issueId: string) {
    return lastValueFrom(
      this.http.get<Issue[]>(
        `/api/workspaces/${workspaceId}/issues/${issueId}/blocking`,
      ),
    );
  }

  getDuplicateOf(workspaceId: string, issueId: string) {
    return lastValueFrom(
      this.http.get<Issue[]>(
        `/api/workspaces/${workspaceId}/issues/${issueId}/duplicate-of`,
      ),
    );
  }

  getDuplicates(workspaceId: string, issueId: string) {
    return lastValueFrom(
      this.http.get<Issue[]>(
        `/api/workspaces/${workspaceId}/issues/${issueId}/duplicates`,
      ),
    );
  }

  getTimeSpent(workspaceId: string, issueId: string) {
    return lastValueFrom(
      this.http.get<TimeSpent>(
        `/api/workspaces/${workspaceId}/issues/${issueId}/time-spent`,
      ),
    );
  }

  searchWorkspaceIssues(
    workspaceId: string,
    search: string,
    signal?: AbortSignal,
  ) {
    return abortableLastValueFrom(
      this.http.get<Issue[]>(
        `/api/workspaces/${workspaceId}/issues?search=${encodeURIComponent(search)}`,
      ),
      signal,
    );
  }

  createIssue(workspaceId: string, issue: CreateIssueRequest) {
    return lastValueFrom(
      this.http.post<Issue>(`/api/workspaces/${workspaceId}/issues`, issue),
    );
  }

  updateIssue(
    workspaceId: string,
    issueId: string,
    req: UpdateIssueRequest,
    signal?: AbortSignal,
  ) {
    return abortableLastValueFrom(
      this.http.patch(`/api/workspaces/${workspaceId}/issues/${issueId}`, req),
      signal,
    );
  }

  updateIssues(workspaceId: string, teamId: string, req: UpdateIssuesRequest) {
    return lastValueFrom(
      this.http.patch<void>(
        `/api/workspaces/${workspaceId}/teams/${teamId}/issues`,
        req,
      ),
    );
  }

  updateIssueDependencies(
    workspaceId: string,
    issueId: string,
    req: UpdateIssueDependenciesRequest,
    signal?: AbortSignal,
  ) {
    return abortableLastValueFrom(
      this.http.patch<Issue>(
        `/api/workspaces/${workspaceId}/issues/${issueId}/dependencies`,
        req,
      ),
      signal,
    );
  }

  deleteIssue(workspaceId: string, issueId: string) {
    return lastValueFrom(
      this.http.delete(`/api/workspaces/${workspaceId}/issues/${issueId}`),
    );
  }
}

function abortableLastValueFrom<T>(
  source: Observable<T>,
  signal?: AbortSignal,
) {
  if (!signal) return lastValueFrom(source);

  return new Promise<T>((resolve, reject) => {
    if (signal.aborted) {
      reject(createAbortError());
      return;
    }

    const subscription = source.subscribe({
      next: resolve,
      error: (error) => {
        signal.removeEventListener('abort', abort);
        reject(error);
      },
      complete: () => signal.removeEventListener('abort', abort),
    });

    function abort() {
      subscription.unsubscribe();
      reject(createAbortError());
    }

    signal.addEventListener('abort', abort, { once: true });
  });
}

function createAbortError() {
  if (typeof DOMException === 'function') {
    return new DOMException('Aborted', 'AbortError');
  }

  const error = new Error('Aborted');
  error.name = 'AbortError';
  return error;
}
