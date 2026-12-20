import { SchemaPath, validate } from '@angular/forms/signals';
import { parseEmails } from '@_shared/utils/parse-emails';

const LOCAL_PART =
  /^[\p{L}\p{M}\p{N}!#$%&'*+/=?^_`{|}~-]+(\.[\p{L}\p{M}\p{N}!#$%&'*+/=?^_`{|}~-]+)*$/u;
// Two or more labels of up to 63 characters, none starting or ending in "-".
const DOMAIN =
  /^([\p{L}\p{N}]([\p{L}\p{M}\p{N}-]{0,61}[\p{L}\p{M}\p{N}])?\.)+[\p{L}\p{N}]([\p{L}\p{M}\p{N}-]{0,61}[\p{L}\p{M}\p{N}])?$/u;

export function emailList(path: SchemaPath<string>, max: number) {
  validate(path, ({ value }) => {
    const emails = parseEmails(value());

    if (emails.length === 0) {
      return { kind: 'required', message: 'Email is required' };
    }

    const errors = emails
      .filter((email) => !isEmail(email))
      .map((email) => ({
        kind: 'email',
        message: `${email}: Not a valid email address`,
      }));

    if (emails.length > max) {
      errors.unshift({
        kind: 'maxEmails',
        message: `You can invite up to ${max} people at once`,
      });
    }

    return errors;
  });
}

// The server's rules for one address, so that it accepts what passes here.
function isEmail(address: string) {
  const [local, domain, ...rest] = address.split('@');

  return (
    domain !== undefined &&
    rest.length === 0 &&
    byteLength(local) <= 64 &&
    byteLength(address) <= 254 &&
    LOCAL_PART.test(local) &&
    DOMAIN.test(domain)
  );
}

function byteLength(text: string) {
  return new TextEncoder().encode(text).length;
}
