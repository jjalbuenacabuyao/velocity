import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import { RoadmapProject } from '@_shared/types';

@Service()
export class RoadmapRepo {
  private readonly http = inject(HttpClient);

  getRoadmap(workspaceId: string) {
    return lastValueFrom(
      this.http.get<RoadmapProject[]>(`/api/workspaces/${workspaceId}/roadmap`),
    );
  }
}
