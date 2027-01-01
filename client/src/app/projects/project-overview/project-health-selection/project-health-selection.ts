import { Component, model } from '@angular/core';
import { HlmSelectImports } from '@spartan-ng/helm/select';
import { ProjectHealth } from '@_shared/types';
import { PROJECT_HEALTHS, projectHealthMeta } from '@_shared/utils';
import { nextControlId } from '@_shared/utils/control-id';
import { ProjectHealthBadge } from '@_shared/ui-widgets/project-health/project-health';

@Component({
  selector: 'vel-project-health-selection',
  imports: [HlmSelectImports, ProjectHealthBadge],
  template: `
    <label class="sr-only" [for]="controlId">How the project is going</label>
    <hlm-select
      [value]="health()"
      [itemToString]="labelOf"
      (valueChange)="select($event)"
    >
      <hlm-select-trigger size="sm" class="h-7!" [buttonId]="controlId">
        <ng-template let-value hlmSelectValueTemplate>
          <vel-project-health [health]="value" />
        </ng-template>
      </hlm-select-trigger>
      <hlm-select-content *hlmSelectPortal>
        <hlm-select-group>
          @for (option of options; track option) {
            <hlm-select-item [value]="option">
              <vel-project-health [health]="option" />
            </hlm-select-item>
          }
        </hlm-select-group>
      </hlm-select-content>
    </hlm-select>
  `,
})
export class ProjectHealthSelection {
  readonly health = model.required<ProjectHealth>();

  protected readonly controlId = nextControlId('project-health');
  protected readonly options = PROJECT_HEALTHS;

  protected readonly labelOf = (health: ProjectHealth) =>
    projectHealthMeta[health].label;

  protected select(health: ProjectHealth | null | undefined) {
    if (health) this.health.set(health);
  }
}
