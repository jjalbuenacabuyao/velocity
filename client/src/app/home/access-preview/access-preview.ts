import { Component, computed, signal } from '@angular/core';
import { HlmToggleGroupImports } from '@spartan-ng/helm/toggle-group';
import { Screenshot } from '@_shared/ui-widgets/screenshot/screenshot';

const ROLES = [
  { id: 'member', name: 'Member', note: 'Sees all of the team’s issues' },
  { id: 'reporter', name: 'Reporter', note: 'Sees only what they filed' },
] as const;
type Role = (typeof ROLES)[number]['id'];

@Component({
  selector: 'vel-access-preview',
  imports: [HlmToggleGroupImports, Screenshot],
  templateUrl: './access-preview.html',
})
export class AccessPreview {
  protected readonly roles = ROLES;
  private readonly roleId = signal<Role>('member');

  protected readonly role = computed(() =>
    ROLES.find((role) => role.id === this.roleId())!,
  );

  protected selectRole(value: unknown) {
    const role = ROLES.find((option) => option.id === value);
    if (role) this.roleId.set(role.id);
  }
}
