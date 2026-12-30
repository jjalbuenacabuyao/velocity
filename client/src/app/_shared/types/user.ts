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
  invitation?: string;
};

export type ResetPasswordRequest = {
  token: string;
  email: string;
  password: string;
  password_confirmation: string;
};

export type UpdateNameRequest = Pick<User, 'firstName' | 'lastName'>;

export type ChangePasswordRequest = {
  current_password: string;
  password: string;
  password_confirmation: string;
};

export type ChangeEmailRequest = {
  email: string;
  password: string;
};

export type EmailChange = {
  email: string;
};

export type LoginRequest = {
  email: string;
  password: string;
};
