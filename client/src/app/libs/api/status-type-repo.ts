import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { StatusType } from '../types';
import { lastValueFrom } from 'rxjs';

@Service()
export class StatusTypeRepo {
  private http = inject(HttpClient);

  getStatusTypes() {
    return lastValueFrom(this.http.get<StatusType[]>('/api/status-types'));
  }
}
