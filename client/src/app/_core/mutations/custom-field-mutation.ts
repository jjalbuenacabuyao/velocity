import { inject, Service } from '@angular/core';
import { mutationOptions } from '@tanstack/angular-query';
import { toast } from '@spartan-ng/brain/sonner';
import { CustomFieldRepo } from '@core/api/custom-field-repo';
import { CustomFieldQuery } from '@core/queries';
import {
  CreateCustomFieldRequest,
  CustomField,
  UpdateCustomFieldRequest,
} from '@_shared/types';
import { apiErrorMessage } from '@_shared/utils';

@Service()
export class CustomFieldMutation {
  private readonly customFieldRepo = inject(CustomFieldRepo);
  private readonly customFieldQuery = inject(CustomFieldQuery);

  create(workspaceId: string) {
    return mutationOptions({
      mutationFn: (req: CreateCustomFieldRequest) =>
        this.customFieldRepo.createCustomField(workspaceId, req),
      onError: (error) => toast.error(apiErrorMessage(error)),
      onSuccess: (_data, _req, _result, context) =>
        context.client.invalidateQueries({ queryKey: this.key(workspaceId) }),
    });
  }

  update(workspaceId: string, fieldId: string) {
    return mutationOptions({
      mutationFn: (req: UpdateCustomFieldRequest) =>
        this.customFieldRepo.updateCustomField(workspaceId, fieldId, req),
      onError: (error) => toast.error(apiErrorMessage(error)),
      onSuccess: async (_data, { options }, _result, context) => {
        await context.client.invalidateQueries({
          queryKey: this.key(workspaceId),
        });
        // An option that was taken away is off its issues too.
        if (options) context.client.invalidateQueries({ queryKey: ['issue'] });
      },
    });
  }

  reorder(workspaceId: string) {
    return mutationOptions({
      mutationFn: ({ id, order }: { id: string; order: string }) =>
        this.customFieldRepo.updateCustomField(workspaceId, id, { order }),
      onMutate: async ({ id, order }, context) => {
        const queryKey = this.key(workspaceId);
        await context.client.cancelQueries({ queryKey });
        const previous = context.client.getQueryData<CustomField[]>(queryKey);

        context.client.setQueryData<CustomField[]>(queryKey, (fields) =>
          fields?.map((field) =>
            field.id === id ? { ...field, order } : field,
          ),
        );

        return previous;
      },
      onError: (error, _vars, previous, context) => {
        toast.error(apiErrorMessage(error));
        context.client.setQueryData(this.key(workspaceId), previous);
      },
      onSettled: (_data, _error, _vars, _result, context) => {
        context.client.invalidateQueries({ queryKey: this.key(workspaceId) });
      },
    });
  }

  delete(workspaceId: string) {
    return mutationOptions({
      mutationFn: (fieldId: string) =>
        this.customFieldRepo.deleteCustomField(workspaceId, fieldId),
      onError: (error) => toast.error(apiErrorMessage(error)),
      onSuccess: (_data, _req, _result, context) => {
        context.client.invalidateQueries({ queryKey: this.key(workspaceId) });
        context.client.invalidateQueries({ queryKey: ['issue'] });
      },
    });
  }

  private key(workspaceId: string) {
    return this.customFieldQuery.keys.customFields(workspaceId);
  }
}
