import { User } from './user';

export type PersonTime = Pick<
  User,
  'id' | 'firstName' | 'lastName' | 'thumbnail'
> & { minutes: number };

export type TimeSpent = {
  minutes: number;
  people: PersonTime[];
  /** Of people whose scrumsheets the user may not see. */
  otherMinutes: number;
};
