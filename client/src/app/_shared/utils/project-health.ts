import {
  lucideCircleCheck,
  lucideOctagonAlert,
  lucideTriangleAlert,
} from '@ng-icons/lucide';
import { ProjectHealth } from '@_shared/types';
import { colorTextMapping } from './color-mapping';

export const PROJECT_HEALTHS: ProjectHealth[] = [
  'on_track',
  'at_risk',
  'off_track',
];

export const projectHealthMeta: Record<
  ProjectHealth,
  { label: string; icon: string; colorClass: string }
> = {
  on_track: {
    label: 'On track',
    icon: lucideCircleCheck,
    colorClass: colorTextMapping['green'],
  },
  at_risk: {
    label: 'At risk',
    icon: lucideTriangleAlert,
    colorClass: colorTextMapping['amber'],
  },
  off_track: {
    label: 'Off track',
    icon: lucideOctagonAlert,
    colorClass: colorTextMapping['red'],
  },
};
