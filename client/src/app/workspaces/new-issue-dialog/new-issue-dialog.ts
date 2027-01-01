import {
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { BrnDialogState } from '@spartan-ng/brain/dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialog, HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmLabelImports } from '@spartan-ng/helm/label';
import { HlmTextareaImports } from '@spartan-ng/helm/textarea';
import { Editor } from '@_shared/ui-widgets/editor/editor';
import { SlashCommandMenu } from '@_shared/ui-widgets/editor/slash-command-menu/slash-command-menu';
import { form, required, FormField, FormRoot } from '@angular/forms/signals';
import { whitespace } from '@_shared/validators';
import { StatusSelection } from '@_shared/ui-widgets/status-selection/status-selection';
import { PriorityLevelSelection } from '@_shared/ui-widgets/priority-level-selection/priority-level-selection';
import { AssigneeSelection } from '@_shared/ui-widgets/assignee-selection/assignee-selection';
import { DateSelection } from '@_shared/ui-widgets/date-selection/date-selection';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';
import { ProjectSelection } from '@_shared/ui-widgets/project-selection/project-selection';
import { CustomFieldInput } from '@_shared/ui-widgets/custom-field-input/custom-field-input';
import { MilestoneSelection } from '@_shared/ui-widgets/milestone-selection/milestone-selection';
import { SprintSelection } from '@_shared/ui-widgets/sprint-selection/sprint-selection';
import { TagSelection } from '@_shared/ui-widgets/tag-selection/tag-selection';
import { TeamSelection } from '@_shared/ui-widgets/team-selection/team-selection';
import { lucideChevronRight } from '@ng-icons/lucide';
import { NgIcon } from '@ng-icons/core';
import { IssueMutation } from '@core/mutations';
import { injectMutation, injectQuery } from '@tanstack/angular-query';
import {
  CreateIssueRequest,
  Issue,
  IssueTemplate,
  MentionScope,
} from '@_shared/types';
import { compareOrder } from '@_shared/utils';
import {
  CustomFieldQuery,
  injectProjectMilestones,
  IssueQuery,
  IssueTemplateQuery,
} from '@core/queries';
import { params } from '@signality/core';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { LoadError } from '@_shared/ui-widgets/load-error/load-error';
import {
  NewIssueDefaults,
  NewIssueDraft,
  UnfinishedIssue,
} from './new-issue-draft';
import {
  AppliedTemplate,
  withoutTemplate,
  withTemplate,
} from './issue-template-fill';
import { TemplateSelection } from './template-selection/template-selection';
import { showFormErrors } from '@_shared/utils/show-form-errors';

@Component({
  selector: 'vel-new-issue-dialog',
  imports: [
    LoadError,
    HlmSkeletonImports,
    HlmDialogImports,
    HlmButtonImports,
    HlmFieldImports,
    HlmLabelImports,
    HlmInputImports,
    HlmTextareaImports,
    Editor,
    SlashCommandMenu,
    FormField,
    FormRoot,
    StatusSelection,
    PriorityLevelSelection,
    AssigneeSelection,
    DateSelection,
    HlmTooltipImports,
    ProjectSelection,
    SprintSelection,
    TagSelection,
    TeamSelection,
    MilestoneSelection,
    CustomFieldInput,
    TemplateSelection,
    NgIcon,
  ],
  templateUrl: './new-issue-dialog.html',
  styleUrl: './new-issue-dialog.css',
})
export class NewIssueDialog {
  readonly defaultStatusId = input<string | null>(null);
  readonly defaultPriorityLevelId = input<string | null>(null);
  readonly defaultAssigneeId = input<string | null>(null);
  readonly defaultSprintId = input<string | null>(null);
  readonly defaultProjectId = input<string | null>(null);
  readonly defaultMilestoneId = input<string | null>(null);
  readonly defaultTeamId = input<string | null>(null);

  private issueMutation = inject(IssueMutation);
  private issueQuery = inject(IssueQuery);
  private readonly issueTemplateQuery = inject(IssueTemplateQuery);
  private readonly customFieldQuery = inject(CustomFieldQuery);

  private routeParams = params<{ workspaceId: string; teamId: string }>();

  private readonly dialog = viewChild.required(HlmDialog);
  protected readonly chevronIcon = lucideChevronRight;

  private readonly workspaceId = computed(() => this.routeParams().workspaceId);
  private readonly teamId = computed(() => this.routeParams().teamId);

  private readonly draft = inject(NewIssueDraft);
  private readonly router = inject(Router);
  private readonly restored = signal<UnfinishedIssue | null>(null);
  private readonly askedStartDate = signal<string | null>(null);
  // Its workspace while it is open. The route may be another's once it closes.
  private readonly openIn = signal<string | null>(null);

  protected readonly applied = signal<AppliedTemplate | null>(null);
  // The issue as a template left it, which the pickers then start from again.
  private readonly refilled = signal<CreateIssueRequest | null>(null);
  protected readonly timesRefilled = signal(0);

  private readonly templatesQuery = injectQuery(() => ({
    ...this.issueTemplateQuery.getIssueTemplates(this.workspaceId() ?? ''),
    enabled: this.openIn() !== null,
  }));
  protected readonly templates = this.templatesQuery.data;

  private readonly customFieldsQuery = injectQuery(() => ({
    ...this.customFieldQuery.getCustomFields(this.workspaceId() ?? ''),
    enabled: this.openIn() !== null,
  }));
  protected readonly customFields = computed(() =>
    [...(this.customFieldsQuery.data() ?? [])].sort((a, b) =>
      compareOrder(a.order, b.order),
    ),
  );

  private readonly defaults = computed<NewIssueDefaults>(() => ({
    statusId: this.defaultStatusId() ?? '',
    priorityLevelId: this.defaultPriorityLevelId(),
    assigneeId: this.defaultAssigneeId(),
    projectId: this.defaultProjectId(),
    milestoneId: this.defaultMilestoneId(),
    sprintId: this.defaultSprintId(),
    teamId: this.defaultTeamId() ?? this.teamId() ?? '',
    startDate: this.askedStartDate(),
  }));

  // The pickers show what they are given rather than what the form holds.
  protected readonly startingIssue = computed<CreateIssueRequest>(() => {
    const refilled = this.refilled();
    if (refilled) return refilled;

    const defaults = this.defaults();
    const restored = this.restored();
    if (!restored) {
      return {
        title: '',
        description: '',
        dueDate: null,
        tagIds: [],
        customFields: {},
        parentIssueId: null,
        ...defaults,
      };
    }

    // The button may ask for something else than the one the draft was started
    // from, such as the status of the column it is in.
    const asked = Object.fromEntries(
      Object.entries(defaults).filter(
        ([field, value]) =>
          value && value !== restored.defaults[field as keyof NewIssueDefaults],
      ),
    );
    const issue: CreateIssueRequest = { ...restored.issue, ...asked };
    if (issue.startDate && issue.dueDate && issue.dueDate < issue.startDate) {
      issue.dueDate = null;
    }
    if (issue.teamId === restored.issue.teamId) return issue;

    // The draft's project and sprint belong to its team.
    return {
      ...issue,
      projectId: defaults.projectId,
      milestoneId: defaults.milestoneId,
      sprintId: defaults.sprintId,
    };
  });

  readonly newIssueModel = signal<CreateIssueRequest>(
    untracked(this.startingIssue),
  );

  protected readonly milestones = injectProjectMilestones(
    () => this.newIssueModel().projectId,
  );

  protected readonly mentionScope = computed<MentionScope | undefined>(() => {
    const { teamId } = this.newIssueModel();
    if (!teamId) return undefined;

    return { workspaceId: this.workspaceId(), type: 'team', id: teamId };
  });

  readonly newIssueForm = form(
    this.newIssueModel,
    (schema) => {
      required(schema.title, {
        message: 'Title is required',
      });
      whitespace(schema.title, {
        message: 'Title must not be a whitespace',
      });
      required(schema.statusId, {
        message: 'Status is required',
      });
      required(schema.teamId, {
        message: 'Team is required',
      });
    },
    {
      submission: {
        action: async () => this.submit(),
        onInvalid: (form) => showFormErrors(form),
      },
    },
  );

  readonly mutation = injectMutation(() => ({
    ...this.issueMutation.create(this.workspaceId()!),
  }));

  constructor() {
    // Leaving the page takes the dialog with it, without closing it first.
    inject(DestroyRef).onDestroy(() => {
      if (!this.mutation.isPending()) this.keepDraft();
    });
  }

  open(startDate: string | null = null) {
    this.askedStartDate.set(startDate);
    this.applied.set(null);
    this.refilled.set(null);
    this.restored.set(this.draft.in(this.workspaceId()));
    this.newIssueModel.set(this.startingIssue());
    this.newIssueForm().reset();
    this.openIn.set(this.workspaceId() ?? null);
    this.dialog().open();
  }

  protected onStateChanged(state: BrnDialogState) {
    if (state === 'closed') this.keepDraft();
  }

  protected applyTemplate(template: IssueTemplate | null) {
    const applied = this.applied();
    const issue = applied
      ? withoutTemplate(this.newIssueModel(), applied)
      : this.newIssueModel();
    const filled = template
      ? withTemplate(issue, template)
      : { issue, applied: null };

    this.applied.set(filled.applied);
    this.refilled.set(filled.issue);
    this.newIssueModel.set(filled.issue);
    this.timesRefilled.update((times) => times + 1);
  }

  protected setCustomField(fieldId: string, value: string | null) {
    this.newIssueModel.update((issue) => {
      const customFields = { ...issue.customFields };
      if (value === null) delete customFields[fieldId];
      else customFields[fieldId] = value;

      return { ...issue, customFields };
    });
  }

  /** Closes it for good, unlike a click outside, which may be a slip. */
  protected discard() {
    this.dialog().close();
    this.draft.clear();
  }

  private keepDraft() {
    const workspaceId = this.openIn();
    if (!workspaceId) return;

    this.openIn.set(null);
    const issue = this.newIssueModel();
    const applied = this.applied();
    const typed = applied ? withoutTemplate(issue, applied) : issue;
    if (!typed.title.trim() && !typed.description.trim()) {
      this.draft.clear();
      return;
    }

    this.draft.keep({ workspaceId, issue, defaults: this.defaults() });
  }

  private openIssue({ id, workspaceId, teamId }: Issue) {
    void this.router.navigate([
      '/workspaces',
      workspaceId,
      'teams',
      teamId,
      'issues',
      id,
    ]);
  }

  private submit() {
    if (this.newIssueForm().invalid() || this.mutation.isPending()) return;

    const issue = this.newIssueForm().value();
    // The project may have changed since the milestone was picked.
    const milestoneId =
      this.milestones()?.find(({ id }) => id === issue.milestoneId)?.id ?? null;

    this.mutation.mutate(
      { ...issue, milestoneId },
      {
        onSuccess: (issue) => {
          this.discard();
          this.openIssue(issue);
        },
      },
    );
  }
}
