import { inject, Service } from '@angular/core';
import { mutationOptions, QueryClient } from '@tanstack/angular-query';
import { AutomationRepo } from '@core/api/automation-repo';
import { AutomationQuery } from '@core/queries';
import {
  Automation,
  CreateAutomationRequest,
  TestSubject,
  UpdateAutomationRequest,
} from '@_shared/types';

@Service()
export class AutomationMutation {
  private automationRepo = inject(AutomationRepo);
  private automationQuery = inject(AutomationQuery);

  readonly keys = {
    create: ['automation', 'create'],
    update: (automationId: string) => ['automation', 'update', automationId],
    delete: (automationId: string) => ['automation', 'delete', automationId],
    test: (automationId: string) => ['automation', 'test', automationId],
  };

  create(workspaceId: string) {
    return mutationOptions({
      mutationKey: this.keys.create,
      mutationFn: (req: CreateAutomationRequest) =>
        this.automationRepo.createAutomation(workspaceId, req),
      onSuccess: (data, vars, onMutateResult, context) => {
        context.client.setQueryData(
          this.automationQuery.keys.automation(workspaceId, data.id),
          data,
        );
        context.client.setQueryData(
          this.automationQuery.keys.list(workspaceId),
          (old: Automation[] | undefined) => (old ? [data, ...old] : old),
        );
      },
      onSettled: (data, error, vars, onMutateResult, context) =>
        context.client.invalidateQueries({
          queryKey: this.automationQuery.keys.list(workspaceId),
        }),
    });
  }

  update(workspaceId: string, automationId: string) {
    return mutationOptions({
      mutationKey: this.keys.update(automationId),
      mutationFn: (req: UpdateAutomationRequest) =>
        this.automationRepo.updateAutomation(workspaceId, automationId, req),
      onSuccess: (data, vars, onMutateResult, context) =>
        this.store(context.client, workspaceId, data),
      onSettled: (data, error, vars, onMutateResult, context) =>
        context.client.invalidateQueries({
          queryKey: this.automationQuery.keys.list(workspaceId),
        }),
    });
  }

  /** The list's on/off switches flip at once, and go back if the save fails. */
  setEnabled(workspaceId: string) {
    return mutationOptions({
      mutationKey: ['automation', 'enabled'],
      mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) =>
        this.automationRepo.updateAutomation(workspaceId, id, { enabled }),
      onMutate: ({ id, enabled }, context) => {
        const listKey = this.automationQuery.keys.list(workspaceId);
        const prevList = context.client.getQueryData<Automation[]>(listKey);
        context.client.setQueryData(listKey, (old: Automation[] | undefined) =>
          old?.map((automation) =>
            automation.id === id ? { ...automation, enabled } : automation,
          ),
        );

        return { prevList };
      },
      onError: (error, vars, onMutateResult, context) => {
        if (onMutateResult?.prevList) {
          context.client.setQueryData(
            this.automationQuery.keys.list(workspaceId),
            onMutateResult.prevList,
          );
        }
      },
      onSuccess: (data, vars, onMutateResult, context) =>
        this.store(context.client, workspaceId, data),
    });
  }

  private store(client: QueryClient, workspaceId: string, data: Automation) {
    client.setQueryData(
      this.automationQuery.keys.automation(workspaceId, data.id),
      data,
    );
    client.setQueryData(
      this.automationQuery.keys.list(workspaceId),
      (old: Automation[] | undefined) =>
        old?.map((automation) =>
          automation.id === data.id ? data : automation,
        ),
    );
  }

  delete(workspaceId: string) {
    return mutationOptions({
      mutationKey: ['automation', 'delete'],
      mutationFn: (automationId: string) =>
        this.automationRepo.deleteAutomation(workspaceId, automationId),
      onSuccess: (data, automationId, onMutateResult, context) => {
        context.client.setQueryData(
          this.automationQuery.keys.list(workspaceId),
          (old: Automation[] | undefined) =>
            old?.filter((automation) => automation.id !== automationId),
        );
        context.client.removeQueries({
          queryKey: this.automationQuery.keys.automation(
            workspaceId,
            automationId,
          ),
        });
      },
    });
  }

  test(workspaceId: string, automationId: string) {
    return mutationOptions({
      mutationKey: this.keys.test(automationId),
      mutationFn: (subject: TestSubject) =>
        this.automationRepo.testAutomation(workspaceId, automationId, subject),
      onSettled: (data, error, vars, onMutateResult, context) => {
        context.client.invalidateQueries({
          queryKey: this.automationQuery.keys.runs(workspaceId, automationId),
        });
        context.client.invalidateQueries({
          queryKey: this.automationQuery.keys.list(workspaceId),
        });
      },
    });
  }
}
