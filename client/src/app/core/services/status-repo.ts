import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { apiUrl } from '@core/config/app-config';
import { lastValueFrom } from 'rxjs';
import { Status } from '../types';

@Injectable({
  providedIn: 'root',
})
export class StatusRepo {
  private readonly http = inject(HttpClient);

  getStatusesByProjectId(projectId: number) {
    return lastValueFrom(
      this.http.get<Status[]>(apiUrl('/api/statuses'), {
        params: {
          projectId
        }
      })
    )
  }
}
