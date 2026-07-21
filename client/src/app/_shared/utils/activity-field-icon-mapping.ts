import {
  lucideAlignLeft,
  lucideCalendarCheck,
  lucideCalendarClock,
  lucideCircleDot,
  lucideFolder,
  lucideOctagonX,
  lucideRepeat,
  lucideSignal,
  lucideSparkles,
  lucideTag,
  lucideText,
  lucideUser,
  lucideUsers,
} from '@ng-icons/lucide';
import { ActivityField } from '@_shared/types';

export const activityFieldIconMapping: Record<ActivityField, string> = {
  [ActivityField.Title]: lucideText,
  [ActivityField.Description]: lucideAlignLeft,
  [ActivityField.Status]: lucideCircleDot,
  [ActivityField.Assignee]: lucideUser,
  [ActivityField.PriorityLevel]: lucideSignal,
  [ActivityField.StartDate]: lucideCalendarClock,
  [ActivityField.DueDate]: lucideCalendarCheck,
  [ActivityField.Project]: lucideFolder,
  [ActivityField.Sprint]: lucideRepeat,
  [ActivityField.Team]: lucideUsers,
  [ActivityField.Tags]: lucideTag,
  [ActivityField.Created]: lucideSparkles,
  [ActivityField.Dependency]: lucideOctagonX,
};
