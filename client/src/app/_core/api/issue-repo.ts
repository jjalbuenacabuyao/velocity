import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom, Observable } from 'rxjs';
import {
  CreateIssueRequest,
  Issue,
  UpdateIssueDependenciesRequest,
  UpdateIssueRequest,
} from '@_shared/types';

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

  getProjectIssues(workspaceId: string, projectId: string) {
    return lastValueFrom(
      this.http.get<Issue[]>(
        `/api/workspaces/${workspaceId}/projects/${projectId}/issues`,
      ),
    );
  }

  getMyIssues(workspaceId: string) {
    return lastValueFrom(
      this.http.get<Issue[]>(`/api/me/issues?workspaceId=${workspaceId}`),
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

  searchWorkspaceIssues(workspaceId: string, search: string) {
    return lastValueFrom(
      this.http.get<Issue[]>(
        `/api/workspaces/${workspaceId}/issues?search=${encodeURIComponent(search)}`,
      ),
    );
  }

  createIssue(
    workspaceId: string,
    issue: CreateIssueRequest & { order: string },
  ) {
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
