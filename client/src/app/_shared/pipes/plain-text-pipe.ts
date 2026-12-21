import { Pipe, PipeTransform } from '@angular/core';

/** The text of a value that may be HTML from the editor. */
export function toPlainText(value: string | null | undefined): string {
  if (!value) return '';

  const spaced = value
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/(p|div|h[1-6]|li|tr|blockquote|pre)>/gi, ' ');

  const text =
    new DOMParser().parseFromString(spaced, 'text/html').body.textContent ?? '';
  return text.replace(/\s+/g, ' ').trim();
}

@Pipe({ name: 'plainText' })
export class PlainTextPipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    return toPlainText(value);
  }
}
