import {
  lucideCircleCheck,
  lucideClipboardList,
  lucideLoaderCircle,
  lucidePencilRuler,
} from '@ng-icons/lucide';
import { SprintStatusType } from '@_shared/types';

export const sprintStatusIconMapping: Record<SprintStatusType, string> = {
  [SprintStatusType.Draft]: lucidePencilRuler,
  [SprintStatusType.Planning]: lucideClipboardList,
  [SprintStatusType.Active]: lucideLoaderCircle,
  [SprintStatusType.Done]: lucideCircleCheck,
};
