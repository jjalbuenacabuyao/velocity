import { Component, input, output } from '@angular/core';
import { HlmToggleGroupImports } from '@spartan-ng/helm/toggle-group';
import { ReportUnit } from '@_shared/types';

@Component({
  selector: 'vel-report-unit-toggle',
  imports: [HlmToggleGroupImports],
  template: `
    <hlm-toggle-group
      type="single"
      variant="outline"
      size="sm"
      aria-label="Count by"
      [value]="unit()"
      [nullable]="false"
      (valueChange)="select($event)"
    >
      <button hlmToggleGroupItem type="button" value="points">Points</button>
      <button hlmToggleGroupItem type="button" value="issues">Issues</button>
    </hlm-toggle-group>
  `,
})
export class ReportUnitToggle {
  readonly unit = input.required<ReportUnit>();
  readonly unitChosen = output<ReportUnit>();

  protected select(value: unknown) {
    if (value === 'points' || value === 'issues') this.unitChosen.emit(value);
  }
}
