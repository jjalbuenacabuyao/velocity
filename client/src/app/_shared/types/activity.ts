import { Base } from './base';
import { ActivityField } from './activity-field';
import { User } from './user';

export type Activity = Base & {
  message: string;
  activityField: ActivityField;
  issueId: string;
  createdBy: Pick<User, 'id' | 'firstName' | 'lastName' | 'thumbnail'>;
};
