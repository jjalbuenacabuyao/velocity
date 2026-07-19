import {
  lucideCircleCheck,
  lucideLoaderCircle,
  lucidePencilRuler,
} from '@ng-icons/lucide';
import { SprintStatusType } from '../types';

export const sprintStatusIconMapping: Record<SprintStatusType, string> = {
  [SprintStatusType.Draft]: lucidePencilRuler,
  [SprintStatusType.Active]: lucideLoaderCircle,
  [SprintStatusType.Done]: lucideCircleCheck,
};
