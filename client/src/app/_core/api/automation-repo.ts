import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import {
  Automation,
  AutomationRun,
  CreateAutomationRequest,
  TestSubject,
  UpdateAutomationRequest,
} from '@_shared/types';

@Service()
export class AutomationRepo {
  private http = inject(HttpClient);

  private url(workspaceId: string, automationId?: string) {
    const base = `/api/workspaces/${workspaceId}/automations`;

    return automationId === undefined ? base : `${base}/${automationId}`;
  }

  getAutomations(workspaceId: string) {
    return lastValueFrom(this.http.get<Automation[]>(this.url(workspaceId)));
  }

  getAutomation(workspaceId: string, automationId: string) {
    return lastValueFrom(
      this.http.get<Automation>(this.url(workspaceId, automationId)),
    );
  }

  createAutomation(workspaceId: string, req: CreateAutomationRequest) {
    return lastValueFrom(
      this.http.post<Automation>(this.url(workspaceId), req),
    );
  }

  updateAutomation(
    workspaceId: string,
    automationId: string,
    req: UpdateAutomationRequest,
  ) {
    return lastValueFrom(
      this.http.patch<Automation>(this.url(workspaceId, automationId), req),
    );
  }

  deleteAutomation(workspaceId: string, automationId: string) {
    return lastValueFrom(this.http.delete(this.url(workspaceId, automationId)));
  }

  getRuns(workspaceId: string, automationId: string) {
    return lastValueFrom(
      this.http.get<AutomationRun[]>(
        `${this.url(workspaceId, automationId)}/runs`,
      ),
    );
  }

  testAutomation(
    workspaceId: string,
    automationId: string,
    subject: TestSubject,
  ) {
    return lastValueFrom(
      this.http.post<AutomationRun>(
        `${this.url(workspaceId, automationId)}/runs`,
        subject,
      ),
    );
  }
}
