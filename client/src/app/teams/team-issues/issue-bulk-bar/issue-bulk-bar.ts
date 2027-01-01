import { Component, computed, inject, input, output } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideX } from '@ng-icons/lucide';
import { injectMutation, injectQuery } from '@tanstack/angular-query';
import { params } from '@signality/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmComboboxImports } from '@spartan-ng/helm/combobox';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import {
  PriorityLevelQuery,
  ProjectQuery,
  SprintQuery,
  StatusQuery,
  UserQuery,
} from '@core/queries';
import { IssueMutation } from '@core/mutations';
import { Issue, IssueChanges } from '@_shared/types';
import {
  getGroupOptionsFromCounts,
  GroupOption,
  issueFilterFieldMeta,
} from '@_shared/utils';
import { GroupGlyph } from '@_shared/ui-widgets/group-glyph/group-glyph';

const FIELDS = [
  { id: 'status', key: 'statusId' },
  { id: 'priority', key: 'priorityLevelId' },
  { id: 'assignee', key: 'assigneeId' },
  { id: 'project', key: 'projectId' },
  { id: 'sprint', key: 'sprintId' },
] as const;

type FieldKey = (typeof FIELDS)[number]['key'];

const NO_VALUE_ID = 'none';

@Component({
  selector: 'vel-issue-bulk-bar',
  imports: [
    GroupGlyph,
    HlmButtonImports,
    HlmComboboxImports,
    HlmTooltipImports,
    NgIcon,
  ],
  templateUrl: './issue-bulk-bar.html',
  host: {
    class: 'flex shrink-0 justify-center px-4 pt-1 pb-3',
    '(document:keydown.escape)': 'clearOnEscape($event)',
  },
})
export class IssueBulkBar {
  readonly issues = input.required<Issue[]>();
  readonly cleared = output();

  protected readonly clearIcon = lucideX;

  private readonly statusQueryService = inject(StatusQuery);
  private readonly priorityLevelQueryService = inject(PriorityLevelQuery);
  private readonly userQueryService = inject(UserQuery);
  private readonly projectQueryService = inject(ProjectQuery);
  private readonly sprintQueryService = inject(SprintQuery);
  private readonly issueMutationService = inject(IssueMutation);

  private readonly routeParams = params<{ workspaceId: string }>();
  private readonly workspaceId = computed(
    () => this.routeParams().workspaceId ?? '',
  );

  // Null when the issues are in several teams, which share no projects or
  // sprints.
  private readonly teamId = computed(() => {
    const teamIds = new Set(this.issues().map((issue) => issue.teamId));

    return teamIds.size === 1 ? [...teamIds][0] : null;
  });
  protected readonly spansTeams = computed(() => this.teamId() === null);

  private readonly statusQuery = injectQuery(() => ({
    ...this.statusQueryService.getWorkspaceStatuses(this.workspaceId()),
    enabled: this.workspaceId() !== '',
  }));
  private readonly priorityLevelsQuery = injectQuery(() => ({
    ...this.priorityLevelQueryService.getWorkspacePriorityLevels(
      this.workspaceId(),
    ),
    enabled: this.workspaceId() !== '',
  }));
  private readonly membersQuery = injectQuery(() => ({
    ...this.userQueryService.getWorkspaceMembers(this.workspaceId()),
    enabled: this.workspaceId() !== '',
  }));
  private readonly projectsQuery = injectQuery(() => ({
    ...this.projectQueryService.getTeamProjects(
      this.workspaceId(),
      this.teamId() ?? '',
    ),
    enabled: this.workspaceId() !== '' && this.teamId() !== null,
  }));
  private readonly sprintsQuery = injectQuery(() => ({
    ...this.sprintQueryService.getTeamSprints(
      this.workspaceId(),
      this.teamId() ?? '',
    ),
    enabled: this.workspaceId() !== '' && this.teamId() !== null,
  }));

  protected readonly fields = computed(() => {
    const isOneTeam = !this.spansTeams();
    const refs = {
      statuses: this.statusQuery.data() ?? [],
      priorityLevels: this.priorityLevelsQuery.data() ?? [],
      members: this.membersQuery.data() ?? [],
      projects: isOneTeam ? (this.projectsQuery.data() ?? []) : [],
      sprints: isOneTeam ? (this.sprintsQuery.data() ?? []) : [],
    };

    return FIELDS.map(({ id, key }) => {
      const options = getGroupOptionsFromCounts(id, refs, {}, true);
      const values = new Set(
        this.issues().map((issue) => issue[key] ?? NO_VALUE_ID),
      );

      return {
        id,
        key,
        ...issueFilterFieldMeta[id],
        options,
        // What they all have already, if it's the same.
        shared:
          options.find(({ id }) => values.size === 1 && values.has(id)) ?? null,
        isOneTeams: id === 'project' || id === 'sprint',
      };
    });
  });

  private readonly updateMutation = injectMutation(() =>
    this.issueMutationService.updateMany(this.workspaceId()),
  );

  protected readonly optionToString = (option: GroupOption) => option.label;
  protected readonly isSameOption = (
    option: GroupOption,
    value: GroupOption | null | undefined,
  ) => option.id === value?.id;

  protected change(key: FieldKey, option: GroupOption | null | undefined) {
    if (!option) return;

    const value = option.id === NO_VALUE_ID ? null : option.id;
    const issues = this.issues().filter((issue) => issue[key] !== value);
    if (issues.length === 0) return;

    const changes: IssueChanges = { [key]: value };
    this.updateMutation.mutate({ issues, changes });
  }

  // A menu or an issue open over the view closes first.
  protected clearOnEscape(event: Event) {
    const { target } = event;
    if (
      event.defaultPrevented ||
      (target instanceof Element && target.closest('.cdk-overlay-container'))
    ) {
      return;
    }

    this.cleared.emit();
  }
}
