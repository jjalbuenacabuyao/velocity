import { Base } from './base';

export type CustomFieldType =
  'text' | 'number' | 'date' | 'select' | 'checkbox';

export type CustomFieldOption = {
  id: string;
  name: string;
  color: string;
};

export type CustomField = Base & {
  workspaceId: string;
  name: string;
  type: CustomFieldType;
  order: string;
  options: CustomFieldOption[];
};

/**
 * An issue's values by field, without the fields that have none: the option's ID
 * for a select, "true" for a ticked checkbox, YYYY-MM-DD for a date.
 */
export type CustomFieldValues = Record<string, string>;

export type CustomFieldOptionRequest = Omit<CustomFieldOption, 'id'> & {
  // Left out for a new option.
  id?: string;
};

export type CreateCustomFieldRequest = Pick<
  CustomField,
  'name' | 'type' | 'order'
> & { options?: CustomFieldOptionRequest[] };

export type UpdateCustomFieldRequest = Partial<
  Omit<CreateCustomFieldRequest, 'type'>
>;
