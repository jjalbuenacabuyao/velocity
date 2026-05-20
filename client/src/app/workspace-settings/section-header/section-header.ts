import { Directive } from '@angular/core';

@Directive({
  selector: 'h2[velSectionHeader]',
  host: {
    class: 'title-medium text-on-surface-variant',
  },
})
export class SectionHeader {}
