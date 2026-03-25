import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { apiUrl } from '@core/config/app-config';
import { lastValueFrom } from 'rxjs';
import { User } from '../types';
import { UpdateUserRequest } from '@core/types/user';

@Injectable({
  providedIn: 'root',
})
export class UserRepo {
  private http = inject(HttpClient);

  getAllUsers() {
    return lastValueFrom(this.http.get<User[]>(apiUrl('/api/users')));
  }

  getMe() {
    return lastValueFrom(this.http.get<User>(apiUrl('/api/users/me')));
  }

  createUser(email: string, firstName: string, lastName: string) {
    return lastValueFrom(
      this.http.post<User>(apiUrl('/api/users'), {
        email,
        firstName,
        lastName,
      }),
    );
  }

  updateUser(req: UpdateUserRequest) {
    return lastValueFrom(
      this.http.put<User>(apiUrl('/api/users/me'), req),
    )
  }
}
