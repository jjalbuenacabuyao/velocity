import { Service } from '@angular/core';
import { NativeDateAdapter } from '@angular/material/core';

const SHORT_TIME = /^(\d{1,2}?)[:.]?(\d{2})?\s*([ap])?\.?(?:m\.?)?$/i;

/** Also reads a time that is typed short: "9", "9am" or "930". */
@Service()
export class TimeAdapter extends NativeDateAdapter {
  override parseTime(value: unknown, format?: unknown): Date | null {
    const short = typeof value === 'string' && value.trim().match(SHORT_TIME);
    if (!short) return super.parseTime(value, format);

    const [, hours, minutes = '00', half] = short;

    return super.parseTime(
      `${hours}:${minutes}${half ? ` ${half}M` : ''}`,
      format,
    );
  }
}
