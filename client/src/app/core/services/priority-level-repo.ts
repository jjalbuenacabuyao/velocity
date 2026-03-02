import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import { PriorityLevel } from '../types';

@Injectable({
  providedIn: 'root',
})
export class PriorityLevelRepo {
  private readonly http = inject(HttpClient);

  getPriorityLevelsByProjectId(projectId: number) {
    return lastValueFrom(
      this.http.get<PriorityLevel[]>("/api/prioritylevels", {
        params: {
          projectId
        }
      })
    )
  }
}
