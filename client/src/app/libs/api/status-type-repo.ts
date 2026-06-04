import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { StatusType } from '../types';
import { lastValueFrom } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class StatusTypeRepo {
  private http = inject(HttpClient);

  getStatusTypes() {
    return lastValueFrom(this.http.get<StatusType[]>('/api/status-types'));
  }
}
