import { computed, Service, signal } from '@angular/core';

@Service()
export class RouteParams {
  private readonly _workspaceId = signal<string | null>(null);
  readonly workspaceId = computed(() => this._workspaceId());

  private readonly _teamId = signal<string | null>(null);
  readonly teamId = computed(() => this._teamId());

  private readonly _issueId = signal<string | null>(null);
  readonly issueId = computed(() => this._issueId());

  setWorkspaceId(workspaceId: string | null) {
    this._workspaceId.set(workspaceId);
  }

  setTeamId(teamId: string | null) {
    this._teamId.set(teamId);
  }

  setIssueId(issueId: string | null) {
    this._issueId.set(issueId);
  }
}
