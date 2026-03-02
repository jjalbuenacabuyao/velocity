import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import { CreateIssueRequest, MinimalIssue } from '../../core/types';

@Injectable({
  providedIn: 'root',
})
export class IssueRepo {
  private readonly http = inject(HttpClient);
  
  getIssuesByProjectId(projectId: number){
    return lastValueFrom(
      this.http.get<MinimalIssue[]>('/api/issues', { 
        params: {
          projectId
        }
      })
    )
  }

  createIssue(request: CreateIssueRequest){
    return lastValueFrom(
      this.http.post<MinimalIssue>('/api/issues', request)
    )
  }
}
