import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import { CreateUserRequest, User } from '../types';

@Injectable({
  providedIn: 'root',
})
export class UserRepo {
  private http = inject(HttpClient);

  signUp(req: CreateUserRequest) {
    return lastValueFrom(
      this.http.post<User>('/api/signup', req)
    )
  }
}
