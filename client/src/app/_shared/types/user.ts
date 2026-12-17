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

export type RegisterRequest = {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  password_confirmation: string;
  /** The token of an invitation to accept along with signing up. */
  invitation?: string;
};

export type LoginRequest = {
  email: string;
  password: string;
};
