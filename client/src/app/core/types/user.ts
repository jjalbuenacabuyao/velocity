export type User = {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  thumbnail: string;
}

export type UpdateUserRequest = Omit<User, 'id' | 'email'>;