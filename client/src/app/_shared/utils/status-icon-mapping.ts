import {
  lucideBan,
  lucideCircleCheck,
  lucideCircleDashed,
  lucideContrast,
  lucideCopy,
} from '@ng-icons/lucide';
import { StatusType } from '@_shared/types';

export const statusIconMapping: Record<StatusType, string> = {
  [StatusType.Backlog]: lucideCircleDashed,
  [StatusType.InProgress]: lucideContrast,
  [StatusType.Done]: lucideCircleCheck,
  [StatusType.Cancelled]: lucideBan,
  [StatusType.Duplicate]: lucideCopy,
};
