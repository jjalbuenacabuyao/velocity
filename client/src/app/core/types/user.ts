export type User = {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  thumbnail: string;
}

export type CreateUserRequest = Omit<User, 'id' | 'thumbnail'>;

export type UpdateUserRequest = Partial<Omit<User, 'id' | 'email'>>;