import { Pipe, PipeTransform } from '@angular/core';

// Strips all markup from a rich-text (HTML) string and returns just its text
// content, with runs of whitespace collapsed to a single space. Used where a
// description must render as uniform plain text regardless of the markup it
// holds (e.g. a truncated table cell).
//
// DOMParser produces an inert document — no scripts run and no resources load —
// so this is safe even for untrusted HTML.
@Pipe({ name: 'plainText' })
export class PlainTextPipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    if (!value) return '';

    // textContent runs adjacent block elements together (e.g. a heading and the
    // next paragraph), so turn line breaks and block boundaries into spaces
    // before stripping the remaining tags.
    const spaced = value
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<\/(p|div|h[1-6]|li|tr|blockquote)>/gi, ' ');

    const text =
      new DOMParser().parseFromString(spaced, 'text/html').body.textContent ??
      '';
    return text.replace(/\s+/g, ' ').trim();
  }
}
