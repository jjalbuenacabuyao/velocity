import { Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { injectMutation, injectQuery } from '@tanstack/angular-query';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideEllipsis,
  lucidePlus,
  lucideSearch,
  lucideTrash2,
  lucideWorkflow,
} from '@ng-icons/lucide';
import { DateTime } from 'luxon';
import { toast } from '@spartan-ng/brain/sonner';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { HlmIconImports } from '@spartan-ng/helm/icon';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { HlmSelectImports } from '@spartan-ng/helm/select';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmSwitchImports } from '@spartan-ng/helm/switch';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { AutomationMutation } from '@core/mutations';
import { AutomationQuery } from '@core/queries';
import { injectManagedTeams } from '@core/permissions/managed-teams';
import { injectPageTitle } from '@core/navigation/page-title';
import { EmptyState } from '@_shared/ui-widgets/empty-state/empty-state';
import { UserAvatar } from '@_shared/ui-widgets/user-avatar/user-avatar';
import { Automation } from '@_shared/types';
import { apiErrorMessage } from '@_shared/utils';
import { RunStatusBadge } from './automation-designer/run-history/run-status-badge';
import {
  countSteps,
  toneClasses,
  triggerFieldOptions,
  triggerOption,
} from './automation-catalog';
import { injectWorkspaceRefs } from './workspace-refs';
import { AutomationTemplates } from './automation-templates/automation-templates';
import { NewAutomationDialog } from './new-automation-dialog/new-automation-dialog';
import { DeleteAutomationAlertDialog } from './delete-automation-alert-dialog/delete-automation-alert-dialog';

/** Every automation of the teams the user is in. */
@Component({
  selector: 'vel-automations',
  imports: [
    RouterLink,
    NgIcon,
    HlmButtonImports,
    HlmDropdownMenuImports,
    HlmIconImports,
    HlmInputGroupImports,
    HlmSelectImports,
    HlmSkeletonImports,
    HlmSwitchImports,
    HlmTableImports,
    HlmTooltipImports,
    EmptyState,
    UserAvatar,
    RunStatusBadge,
    AutomationTemplates,
    NewAutomationDialog,
    DeleteAutomationAlertDialog,
  ],
  templateUrl: './automations.html',
  styleUrl: './automations.css',
  providers: [
    provideIcons({
      lucideEllipsis,
      lucidePlus,
      lucideSearch,
      lucideTrash2,
    }),
  ],
})
export class Automations {
  readonly workspaceId = input.required<string>();

  private readonly router = inject(Router);
  private readonly automationQuery = inject(AutomationQuery);
  private readonly automationMutation = inject(AutomationMutation);
  protected readonly lookups = injectWorkspaceRefs();
  private readonly managed = injectManagedTeams();

  protected readonly workflowIcon = lucideWorkflow;
  protected readonly skeletonRows = [0, 1, 2, 3];
  protected readonly toneClasses = toneClasses;
  protected readonly triggerOption = triggerOption;
  protected readonly countSteps = countSteps;

  protected readonly automationsQuery = injectQuery(() =>
    this.automationQuery.getAutomations(this.workspaceId()),
  );

  protected readonly hasNone = computed(
    () => this.automationsQuery.data()?.length === 0,
  );

  protected readonly canCreate = computed(
    () => (this.managed.teams()?.length ?? 0) > 0,
  );

  protected readonly search = signal('');
  protected readonly teamFilter = signal<string>('all');
  protected readonly teamFilterLabel = (id: string) =>
    id === 'all' ? 'All teams' : (this.lookups.teamName(id) ?? '');

  protected readonly teamsWithAutomations = computed(() => {
    const ids = new Set(
      (this.automationsQuery.data() ?? []).map(
        (automation) => automation.teamId,
      ),
    );

    return this.lookups.teams().filter((team) => ids.has(team.id));
  });

  protected readonly automations = computed(() => {
    const term = this.search().trim().toLowerCase();
    const team = this.teamFilter();

    return (this.automationsQuery.data() ?? []).filter(
      (automation) =>
        (team === 'all' || automation.teamId === team) &&
        (term === '' || automation.name.toLowerCase().includes(term)),
    );
  });

  private readonly enabledMutation = injectMutation(() =>
    this.automationMutation.setEnabled(this.workspaceId()),
  );

  private readonly syncPageTitle = injectPageTitle(() => 'Automations');

  protected triggerSummary(automation: Automation) {
    const trigger = automation.trigger;
    switch (trigger.type) {
      case 'issue.updated': {
        const fields = (trigger.fields ?? []).map(
          (field) =>
            triggerFieldOptions.find((option) => option.value === field)?.label,
        );

        return fields.length
          ? `When ${fields.join(', ').toLowerCase()} changes`
          : 'When an issue is updated';
      }
      case 'schedule': {
        const interval = trigger.interval ?? 1;
        const unit = trigger.frequency ?? 'day';

        return `Every ${interval === 1 ? unit : `${interval} ${unit}s`}`;
      }
      default:
        return triggerOption(trigger.type).label;
    }
  }

  protected relative(iso: string) {
    return DateTime.fromISO(iso).toRelative();
  }

  protected open(automation: Automation) {
    this.router.navigate([
      '/workspaces',
      this.workspaceId(),
      'automations',
      automation.id,
    ]);
  }

  protected newAutomation(template: string | undefined) {
    this.router.navigate(
      ['/workspaces', this.workspaceId(), 'automations', 'new'],
      { queryParams: { template } },
    );
  }

  protected setEnabled(automation: Automation, enabled: boolean) {
    this.enabledMutation.mutate(
      { id: automation.id, enabled },
      {
        onSuccess: () =>
          toast.success(`“${automation.name}” is ${enabled ? 'on' : 'off'}`),
        onError: (error) =>
          toast.error('Couldn’t change it', {
            description: apiErrorMessage(error),
          }),
      },
    );
  }
}
