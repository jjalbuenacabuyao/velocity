import { SchemaPath, validate } from '@angular/forms/signals';

export function whitespace(
  path: SchemaPath<string>,
  options?: { message: string },
) {
  validate(path, ({ value }) => {
    if (value() === '') return null;

    if (value().trim() === '') {
      return {
        kind: 'whitespace',
        message: options?.message || 'Input must not be whitespace',
      };
    }

    return null;
  });
}
