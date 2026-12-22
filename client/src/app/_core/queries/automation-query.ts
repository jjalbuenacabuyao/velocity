import { inject, Service } from '@angular/core';
import { queryOptions } from '@tanstack/angular-query';
import { AutomationRepo } from '@core/api/automation-repo';
import { retryExceptClientErrors, STALE_TIME } from '@core/config';

@Service()
export class AutomationQuery {
  private automationRepo = inject(AutomationRepo);

  readonly keys = {
    all: (workspaceId: string) => ['workspaces', workspaceId, 'automations'],
    list: (workspaceId: string) => [
      'workspaces',
      workspaceId,
      'automations',
      'list',
    ],
    automation: (workspaceId: string, automationId: string) => [
      'workspaces',
      workspaceId,
      'automations',
      'detail',
      automationId,
    ],
    runs: (workspaceId: string, automationId: string) => [
      'workspaces',
      workspaceId,
      'automations',
      'runs',
      automationId,
    ],
  };

  getAutomations(workspaceId: string) {
    return queryOptions({
      queryKey: this.keys.list(workspaceId),
      queryFn: () => this.automationRepo.getAutomations(workspaceId),
      staleTime: STALE_TIME,
    });
  }

  getAutomation(workspaceId: string, automationId: string) {
    return queryOptions({
      queryKey: this.keys.automation(workspaceId, automationId),
      queryFn: () =>
        this.automationRepo.getAutomation(workspaceId, automationId),
      retry: retryExceptClientErrors,
      staleTime: STALE_TIME,
    });
  }

  /** Runs come from the queue, so the history is never trusted to be fresh. */
  getRuns(workspaceId: string, automationId: string) {
    return queryOptions({
      queryKey: this.keys.runs(workspaceId, automationId),
      queryFn: () => this.automationRepo.getRuns(workspaceId, automationId),
      staleTime: 0,
    });
  }
}
