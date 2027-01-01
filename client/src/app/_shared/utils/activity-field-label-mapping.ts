import { ActivityField } from '@_shared/types';

export const activityFieldLabelMapping: Record<ActivityField, string> = {
  [ActivityField.Title]: 'Title',
  [ActivityField.Description]: 'Description',
  [ActivityField.Status]: 'Status',
  [ActivityField.Assignee]: 'Assignee',
  [ActivityField.PriorityLevel]: 'Priority',
  [ActivityField.StartDate]: 'Start date',
  [ActivityField.DueDate]: 'Due date',
  [ActivityField.Project]: 'Project',
  [ActivityField.Sprint]: 'Sprint',
  [ActivityField.Team]: 'Team',
  [ActivityField.Tags]: 'Tags',
  [ActivityField.Created]: 'Created',
  [ActivityField.Dependency]: 'Dependencies',
  [ActivityField.Capacity]: 'Capacity',
  [ActivityField.Issues]: 'Issues',
  [ActivityField.Milestone]: 'Milestone',
  [ActivityField.CustomField]: 'Custom fields',
};
