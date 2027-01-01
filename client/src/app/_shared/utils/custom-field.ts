import {
  lucideCalendar,
  lucideCircleChevronDown,
  lucideHash,
  lucideSquareCheck,
  lucideType,
} from '@ng-icons/lucide';
import { CustomFieldType } from '@_shared/types';

export const customFieldTypeMeta: Record<
  CustomFieldType,
  { label: string; icon: string }
> = {
  text: { label: 'Text', icon: lucideType },
  number: { label: 'Number', icon: lucideHash },
  date: { label: 'Date', icon: lucideCalendar },
  select: { label: 'Select', icon: lucideCircleChevronDown },
  checkbox: { label: 'Checkbox', icon: lucideSquareCheck },
};

export const CUSTOM_FIELD_TYPES = Object.keys(
  customFieldTypeMeta,
) as CustomFieldType[];
