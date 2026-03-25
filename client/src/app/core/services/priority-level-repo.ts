import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { apiUrl } from '@core/config/app-config';
import { lastValueFrom } from 'rxjs';
import { PriorityLevel } from '../types';

@Injectable({
  providedIn: 'root',
})
export class PriorityLevelRepo {
  private readonly http = inject(HttpClient);

  getPriorityLevelsByProjectId(projectId: number) {
    return lastValueFrom(
      this.http.get<PriorityLevel[]>(apiUrl('/api/prioritylevels'), {
        params: {
          projectId
        }
      })
    )
  }
}
