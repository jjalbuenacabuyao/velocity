import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import {
  CreateCustomFieldRequest,
  CustomField,
  UpdateCustomFieldRequest,
} from '@_shared/types';

@Service()
export class CustomFieldRepo {
  private readonly http = inject(HttpClient);

  getCustomFields(workspaceId: string) {
    return lastValueFrom(
      this.http.get<CustomField[]>(
        `/api/workspaces/${workspaceId}/custom-fields`,
      ),
    );
  }

  createCustomField(workspaceId: string, req: CreateCustomFieldRequest) {
    return lastValueFrom(
      this.http.post<CustomField>(
        `/api/workspaces/${workspaceId}/custom-fields`,
        req,
      ),
    );
  }

  updateCustomField(
    workspaceId: string,
    fieldId: string,
    req: UpdateCustomFieldRequest,
  ) {
    return lastValueFrom(
      this.http.patch<CustomField>(
        `/api/workspaces/${workspaceId}/custom-fields/${fieldId}`,
        req,
      ),
    );
  }

  deleteCustomField(workspaceId: string, fieldId: string) {
    return lastValueFrom(
      this.http.delete<void>(
        `/api/workspaces/${workspaceId}/custom-fields/${fieldId}`,
      ),
    );
  }
}
