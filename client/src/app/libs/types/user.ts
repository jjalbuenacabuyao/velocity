export type User = {
  id: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  firstName: string;
  lastName: string;
  email: string;
  thumbnail: string | null;
};

export type CreateUserRequest = {
  firstName: string;
  lastName: string;
  email: string;
};

export type UpdateCurrentUserRequest = {
  thumbnail: string | null;
};
