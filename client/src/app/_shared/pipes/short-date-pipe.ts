import { Pipe, PipeTransform } from '@angular/core';
import { shortDate } from '@_shared/utils/short-date';

@Pipe({ name: 'shortDate' })
export class ShortDatePipe implements PipeTransform {
  transform(value: string | null | undefined): string | null {
    return value ? shortDate(value) : null;
  }
}
