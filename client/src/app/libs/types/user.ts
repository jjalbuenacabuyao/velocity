export type User = {
  id: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  firstName: string;
  lastName: string;
  email: string;
};

export type CreateUserRequest = {
  firstName: string;
  lastName: string;
  email: string;
};
