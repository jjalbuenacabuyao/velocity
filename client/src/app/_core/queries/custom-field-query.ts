import { inject, Service } from '@angular/core';
import { queryOptions } from '@tanstack/angular-query';
import { CustomFieldRepo } from '@core/api/custom-field-repo';
import { STALE_TIME } from '@core/config';

@Service()
export class CustomFieldQuery {
  private readonly customFieldRepo = inject(CustomFieldRepo);

  readonly keys = {
    customFields: (workspaceId: string) => [
      'workspaces',
      workspaceId,
      'custom-fields',
    ],
  };

  getCustomFields(workspaceId: string) {
    return queryOptions({
      queryKey: this.keys.customFields(workspaceId),
      queryFn: () => this.customFieldRepo.getCustomFields(workspaceId),
      staleTime: STALE_TIME,
    });
  }
}
