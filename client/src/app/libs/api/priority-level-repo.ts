import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import { PriorityLevel } from '../types';

@Service()
export class PriorityLevelRepo {
  private http = inject(HttpClient);

  getWorkspacePriotityLevels(workspaceId: string) {
    return lastValueFrom(
      this.http.get<PriorityLevel[]>(`/api/workspaces/${workspaceId}/priority-levels`),
    );
  }
}
