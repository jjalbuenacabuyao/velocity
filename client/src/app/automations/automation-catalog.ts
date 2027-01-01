import {
  lucideCalendarClock,
  lucideCalendarPlus,
  lucideCalendarRange,
  lucideClock,
  lucideFilePlus,
  lucideFlag,
  lucideForward,
  lucideIterationCcw,
  lucideMessageSquare,
  lucideMessageSquarePlus,
  lucidePencil,
  lucidePlay,
  lucideSignalHigh,
  lucideSplit,
  lucideCircleDot,
  lucideSquarePlus,
  lucideTag,
  lucideTags,
  lucideUserPlus,
} from '@ng-icons/lucide';
import {
  ActionKind,
  AutomationStep,
  AutomationTrigger,
  PriorityLevel,
  RuleField,
  RuleOperator,
  RunsOn,
  ScheduleFrequency,
  SprintStatus,
  SprintStatusType,
  SprintTarget,
  Status,
  StatusType,
  StepKind,
  TriggerField,
  TriggerType,
} from '@_shared/types';

/** The colour family of a card, like a connector's in Power Automate. */
export type Tone =
  | 'trigger'
  | 'schedule'
  | 'control'
  | 'issue'
  | 'people'
  | 'comment'
  | 'sprint'
  | 'create';

/**
 * The icon tile and the card's top edge take the tone's colour. Each tile's
 * icon has at least 3:1 against it, and each edge 3:1 against the card.
 */
export const toneClasses: Record<Tone, { tile: string; edge: string }> = {
  trigger: { tile: 'bg-violet-600 text-white', edge: 'border-t-violet-600' },
  schedule: { tile: 'bg-teal-600 text-white', edge: 'border-t-teal-600' },
  control: {
    tile: 'bg-zinc-700 text-white dark:bg-zinc-500',
    edge: 'border-t-zinc-700 dark:border-t-zinc-500',
  },
  issue: { tile: 'bg-indigo-600 text-white', edge: 'border-t-indigo-600' },
  people: {
    tile: 'bg-amber-400 text-amber-950',
    edge: 'border-t-amber-600 dark:border-t-amber-400',
  },
  comment: { tile: 'bg-sky-600 text-white', edge: 'border-t-sky-600' },
  sprint: { tile: 'bg-orange-600 text-white', edge: 'border-t-orange-600' },
  create: { tile: 'bg-emerald-600 text-white', edge: 'border-t-emerald-600' },
};

export type TriggerOption = {
  type: TriggerType;
  label: string;
  description: string;
  icon: string;
  tone: Tone;
  group: 'Issues' | 'Sprints' | 'Schedule';
};

export const triggerOptions: TriggerOption[] = [
  {
    type: 'issue.created',
    label: 'When an issue is created',
    description: 'Runs each time someone files an issue in the team.',
    icon: lucideSquarePlus,
    tone: 'trigger',
    group: 'Issues',
  },
  {
    type: 'issue.updated',
    label: 'When an issue is updated',
    description:
      'Runs when an issue’s fields change — all of them, or the ones you pick.',
    icon: lucidePencil,
    tone: 'trigger',
    group: 'Issues',
  },
  {
    type: 'comment.created',
    label: 'When a comment is added',
    description: 'Runs each time someone comments on one of the team’s issues.',
    icon: lucideMessageSquare,
    tone: 'trigger',
    group: 'Issues',
  },
  {
    type: 'sprint.planned',
    label: 'When a sprint is planned',
    description:
      'Runs when a sprint is ready to plan: it leaves draft, or is created ready.',
    icon: lucideCalendarPlus,
    tone: 'sprint',
    group: 'Sprints',
  },
  {
    type: 'sprint.started',
    label: 'When a sprint starts',
    description: 'Runs when one of the team’s sprints becomes the active one.',
    icon: lucidePlay,
    tone: 'sprint',
    group: 'Sprints',
  },
  {
    type: 'sprint.completed',
    label: 'When a sprint is completed',
    description: 'Runs when one of the team’s sprints is marked done.',
    icon: lucideFlag,
    tone: 'sprint',
    group: 'Sprints',
  },
  {
    type: 'schedule',
    label: 'Recurrence',
    description:
      'Runs on a schedule: every so many hours, days, weeks or months.',
    icon: lucideClock,
    tone: 'schedule',
    group: 'Schedule',
  },
];

export function triggerOption(type: TriggerType) {
  return triggerOptions.find((option) => option.type === type)!;
}

export const triggerGroups = (['Issues', 'Sprints', 'Schedule'] as const).map(
  (group) => ({
    group,
    options: triggerOptions.filter((option) => option.group === group),
  }),
);

/** What a run of the trigger acts on, as the server's `RunsOn` says. */
export function runsOn(trigger: TriggerType): RunsOn {
  switch (trigger) {
    case 'issue.created':
    case 'issue.updated':
    case 'comment.created':
      return 'issue';
    case 'sprint.planned':
    case 'sprint.started':
    case 'sprint.completed':
      return 'sprint';
    case 'schedule':
      return 'nothing';
    default:
      return trigger satisfies never;
  }
}

export const triggerFieldOptions: { value: TriggerField; label: string }[] = [
  { value: 'status', label: 'Status' },
  { value: 'assignee', label: 'Assignee' },
  { value: 'priority', label: 'Priority' },
  { value: 'title', label: 'Title' },
  { value: 'description', label: 'Description' },
  { value: 'tags', label: 'Tags' },
  { value: 'dueDate', label: 'Due date' },
  { value: 'startDate', label: 'Start date' },
  { value: 'project', label: 'Project' },
  { value: 'sprint', label: 'Sprint' },
];

export const frequencyOptions: { value: ScheduleFrequency; label: string }[] = [
  { value: 'hour', label: 'Hour' },
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
];

export type StepOption = {
  kind: StepKind;
  label: string;
  description: string;
  icon: string;
  tone: Tone;
  group: 'Control' | 'Issue' | 'Sprint' | 'Collaboration';
  /** What the run has to act on for the step to work; any if left out. */
  on?: RunsOn[];
};

export const stepOptions: StepOption[] = [
  {
    kind: 'condition',
    label: 'Condition',
    description: 'Do one thing if something is true, another if it isn’t.',
    icon: lucideSplit,
    tone: 'control',
    group: 'Control',
    on: ['issue', 'sprint'],
  },
  {
    kind: 'setStatus',
    label: 'Set status',
    description: 'Move the issue to a status.',
    icon: lucideCircleDot,
    tone: 'issue',
    group: 'Issue',
    on: ['issue'],
  },
  {
    kind: 'setPriority',
    label: 'Set priority',
    description: 'Change or clear the issue’s priority.',
    icon: lucideSignalHigh,
    tone: 'issue',
    group: 'Issue',
    on: ['issue'],
  },
  {
    kind: 'addTags',
    label: 'Add tags',
    description: 'Tag the issue.',
    icon: lucideTag,
    tone: 'issue',
    group: 'Issue',
    on: ['issue'],
  },
  {
    kind: 'removeTags',
    label: 'Remove tags',
    description: 'Take tags off the issue.',
    icon: lucideTags,
    tone: 'issue',
    group: 'Issue',
    on: ['issue'],
  },
  {
    kind: 'setDueDate',
    label: 'Set due date',
    description: 'Make the issue due some days from the run, or clear it.',
    icon: lucideCalendarClock,
    tone: 'issue',
    group: 'Issue',
    on: ['issue'],
  },
  {
    kind: 'assign',
    label: 'Assign issue',
    description: 'Give the issue to someone, or unassign it.',
    icon: lucideUserPlus,
    tone: 'people',
    group: 'Collaboration',
    on: ['issue'],
  },
  {
    kind: 'comment',
    label: 'Add a comment',
    description: 'Post a comment on the issue or sprint, with dynamic content.',
    icon: lucideMessageSquarePlus,
    tone: 'comment',
    group: 'Collaboration',
    on: ['issue', 'sprint'],
  },
  {
    kind: 'createIssue',
    label: 'Create an issue',
    description: 'File a new issue in the team, or a sub-issue of this one.',
    icon: lucideFilePlus,
    tone: 'create',
    group: 'Collaboration',
  },
  {
    kind: 'moveToSprint',
    label: 'Move to a sprint',
    description:
      'Put the issue in the active sprint, the next, or the backlog.',
    icon: lucideIterationCcw,
    tone: 'sprint',
    group: 'Sprint',
    on: ['issue'],
  },
  {
    kind: 'moveUnfinished',
    label: 'Move unfinished issues',
    description:
      'Carry the sprint’s open issues to another sprint, or the backlog.',
    icon: lucideForward,
    tone: 'sprint',
    group: 'Sprint',
    on: ['sprint'],
  },
  {
    kind: 'createSprint',
    label: 'Create a sprint',
    description: 'Add a sprint to the team, starting some days from the run.',
    icon: lucideCalendarRange,
    tone: 'sprint',
    group: 'Sprint',
  },
];

export function stepFits(option: StepOption, on: RunsOn) {
  return !option.on || option.on.includes(on);
}

/** Creating a sprint is for those who run the team, as the server checks. */
export function mayUseStep(kind: StepKind, managesTeam: boolean) {
  return managesTeam || kind !== 'createSprint';
}

/**
 * A personal automation hears of a sprint only when its owner moves it on, and
 * only those who run the team do.
 */
export function mayUseTrigger(type: TriggerType, managesTeam: boolean) {
  return managesTeam || runsOn(type) !== 'sprint';
}

/** Why a step can't run on what the trigger gives it. */
export function misfitMessage(on: RunsOn) {
  switch (on) {
    case 'nothing':
      return 'a scheduled automation can only create issues and sprints.';
    case 'sprint':
      return 'a sprint’s automation has no issue to change.';
    case 'issue':
      return 'only a sprint’s automation has unfinished issues to move.';
    default:
      return on satisfies never;
  }
}

export const sprintTargetLabels: Record<SprintTarget, string> = {
  active: 'The active sprint',
  next: 'The next planned sprint',
  chosen: 'A chosen sprint',
  trigger: 'The sprint that set this off',
  none: 'No sprint (the backlog)',
};

/** Where a step may send issues; the sprint that set the run off only fits one. */
export function sprintTargetsFor(
  kind: 'moveToSprint' | 'moveUnfinished' | 'createIssue',
  on: RunsOn,
): SprintTarget[] {
  if (kind === 'createIssue') {
    return on === 'sprint'
      ? ['trigger', 'active', 'next', 'chosen']
      : ['active', 'next', 'chosen'];
  }

  return ['next', 'active', 'chosen', 'none'];
}

export function stepOption(kind: StepKind) {
  return stepOptions.find((option) => option.kind === kind)!;
}

export type RuleValueKind = 'status' | 'priority' | 'member' | 'tag' | 'text';

export type RuleFieldOption = {
  field: RuleField;
  label: string;
  operators: RuleOperator[];
  value: RuleValueKind | null;
  /** What the run has to have for the rule to test it. */
  on: RunsOn[];
  /** Only a comment's automation has a comment to test. */
  commentOnly?: boolean;
};

export const ruleFieldOptions: RuleFieldOption[] = [
  {
    field: 'status',
    label: 'Status',
    operators: ['is', 'isNot'],
    value: 'status',
    on: ['issue'],
  },
  {
    field: 'priority',
    label: 'Priority',
    operators: ['is', 'isNot', 'isEmpty', 'isNotEmpty'],
    value: 'priority',
    on: ['issue'],
  },
  {
    field: 'assignee',
    label: 'Assignee',
    operators: ['is', 'isNot', 'isEmpty', 'isNotEmpty'],
    value: 'member',
    on: ['issue'],
  },
  {
    field: 'tags',
    label: 'Tags',
    operators: ['contains', 'notContains', 'isEmpty', 'isNotEmpty'],
    value: 'tag',
    on: ['issue'],
  },
  {
    field: 'title',
    label: 'Title',
    operators: ['contains', 'notContains'],
    value: 'text',
    on: ['issue'],
  },
  {
    field: 'dueDate',
    label: 'Due date',
    operators: ['isEmpty', 'isNotEmpty', 'isOverdue'],
    value: null,
    on: ['issue'],
  },
  {
    field: 'project',
    label: 'Project',
    operators: ['isEmpty', 'isNotEmpty'],
    value: null,
    on: ['issue'],
  },
  {
    field: 'sprint',
    label: 'Sprint',
    operators: ['isEmpty', 'isNotEmpty'],
    value: null,
    on: ['issue'],
  },
  {
    field: 'sprintTitle',
    label: 'Sprint title',
    operators: ['contains', 'notContains'],
    value: 'text',
    on: ['sprint'],
  },
  {
    field: 'triggeredBy',
    label: 'Triggered by',
    operators: ['is', 'isNot'],
    value: 'member',
    on: ['issue', 'sprint'],
  },
  {
    field: 'comment',
    label: 'Comment',
    operators: ['contains', 'notContains'],
    value: 'text',
    on: ['issue'],
    commentOnly: true,
  },
];

export function ruleField(field: RuleField) {
  return ruleFieldOptions.find((option) => option.field === field)!;
}

export function ruleFieldsFor(trigger: TriggerType) {
  const on = runsOn(trigger);

  return ruleFieldOptions.filter(
    (option) =>
      option.on.includes(on) &&
      (!option.commentOnly || trigger === 'comment.created'),
  );
}

export const operatorLabels: Record<RuleOperator, string> = {
  is: 'is',
  isNot: 'is not',
  isEmpty: 'is empty',
  isNotEmpty: 'is not empty',
  contains: 'contains',
  notContains: 'does not contain',
  isOverdue: 'is overdue',
};

export function takesValue(operator: RuleOperator) {
  return !['isEmpty', 'isNotEmpty', 'isOverdue'].includes(operator);
}

/** What a token needs to be filled, as the server's `Tokens` say. */
type TokenNeeds = 'issue' | 'sprint' | 'event' | 'comment' | 'nothing';

export type DynamicToken = {
  token: string;
  label: string;
  group: 'Issue' | 'Sprint' | 'Trigger' | 'General';
  needs: TokenNeeds;
};

export const dynamicTokens: DynamicToken[] = [
  { token: 'issue.key', label: 'Issue key', group: 'Issue', needs: 'issue' },
  {
    token: 'issue.title',
    label: 'Issue title',
    group: 'Issue',
    needs: 'issue',
  },
  { token: 'issue.status', label: 'Status', group: 'Issue', needs: 'issue' },
  {
    token: 'issue.priority',
    label: 'Priority',
    group: 'Issue',
    needs: 'issue',
  },
  {
    token: 'issue.assignee',
    label: 'Assignee',
    group: 'Issue',
    needs: 'issue',
  },
  {
    token: 'issue.creator',
    label: 'Created by',
    group: 'Issue',
    needs: 'issue',
  },
  { token: 'issue.dueDate', label: 'Due date', group: 'Issue', needs: 'issue' },
  {
    token: 'sprint.title',
    label: 'Sprint title',
    group: 'Sprint',
    needs: 'sprint',
  },
  {
    token: 'sprint.status',
    label: 'Sprint status',
    group: 'Sprint',
    needs: 'sprint',
  },
  {
    token: 'sprint.startDate',
    label: 'Start date',
    group: 'Sprint',
    needs: 'sprint',
  },
  {
    token: 'sprint.endDate',
    label: 'End date',
    group: 'Sprint',
    needs: 'sprint',
  },
  {
    token: 'trigger.user',
    label: 'Triggered by',
    group: 'Trigger',
    needs: 'event',
  },
  {
    token: 'comment.text',
    label: 'Comment text',
    group: 'Trigger',
    needs: 'comment',
  },
  {
    token: 'team.name',
    label: 'Team name',
    group: 'General',
    needs: 'nothing',
  },
  {
    token: 'automation.name',
    label: 'Automation name',
    group: 'General',
    needs: 'nothing',
  },
  {
    token: 'today',
    label: 'Today’s date',
    group: 'General',
    needs: 'nothing',
  },
];

function tokenFits(needs: TokenNeeds, trigger: TriggerType) {
  switch (needs) {
    case 'issue':
    case 'sprint':
      return runsOn(trigger) === needs;
    case 'event':
      return runsOn(trigger) !== 'nothing';
    case 'comment':
      return trigger === 'comment.created';
    case 'nothing':
      return true;
    default:
      return needs satisfies never;
  }
}

export function tokensFor(trigger: TriggerType) {
  return dynamicTokens.filter((token) => tokenFits(token.needs, trigger));
}

export function newStepId() {
  return crypto.randomUUID();
}

/** What the designer knows of the workspace when it adds a step. */
export type WorkspaceRefs = {
  statuses: Status[];
  priorityLevels: PriorityLevel[];
  sprintStatuses: SprintStatus[];
};

function sprintStatusOfType(refs: WorkspaceRefs, type: SprintStatusType) {
  return (
    refs.sprintStatuses.find((status) => status.sprintStatusType === type)
      ?.id ?? null
  );
}

export function newStep(
  kind: StepKind,
  refs: WorkspaceRefs,
  on: RunsOn,
): AutomationStep {
  const id = newStepId();
  const firstStatus = refs.statuses[0]?.id ?? null;

  switch (kind) {
    case 'condition':
      return {
        id,
        kind,
        match: 'all',
        rules: [
          on === 'sprint'
            ? { field: 'sprintTitle', operator: 'contains', value: '' }
            : { field: 'status', operator: 'is', value: firstStatus },
        ],
        yes: [],
        no: [],
      };
    case 'setStatus':
      return { id, kind, statusId: firstStatus };
    case 'setPriority':
      return { id, kind, priorityLevelId: refs.priorityLevels[0]?.id ?? null };
    case 'assign':
      return { id, kind, assignTo: 'creator', userId: null };
    case 'addTags':
    case 'removeTags':
      return { id, kind, tagIds: [] };
    case 'setDueDate':
      return { id, kind, days: 7 };
    case 'comment':
      return { id, kind, text: '' };
    case 'createIssue':
      return {
        id,
        kind,
        title: '',
        text: '',
        statusId: firstStatus,
        priorityLevelId: null,
        userId: null,
        tagIds: [],
        subIssue: false,
        sprintTo: '',
        sprintId: null,
      };
    case 'moveToSprint':
      return { id, kind, sprintTo: 'active', sprintId: null };
    case 'moveUnfinished':
      return { id, kind, sprintTo: 'next', sprintId: null };
    case 'createSprint':
      return {
        id,
        kind,
        title: '',
        text: '',
        sprintStatusId: sprintStatusOfType(refs, SprintStatusType.Planning),
        startIn: 0,
        length: 14,
      };
    default:
      return kind satisfies never;
  }
}

/** The first step of the next hour, where a new schedule starts. */
export function nextHour() {
  const start = new Date();
  start.setMinutes(0, 0, 0);
  start.setHours(start.getHours() + 1);

  return start.toISOString();
}

export function newTrigger(type: TriggerType): AutomationTrigger {
  switch (type) {
    case 'issue.updated':
      return { type, fields: [] };
    case 'schedule':
      return { type, frequency: 'week', interval: 1, startAt: nextHour() };
    default:
      return { type };
  }
}

export type FlowProblem = { stepId: string | null; message: string };

/** What would keep the automation from saving, as the server checks it. */
export function checkFlow(
  name: string,
  teamId: string | null,
  trigger: AutomationTrigger,
  steps: AutomationStep[],
  managesTeam = true,
): FlowProblem[] {
  const problems: FlowProblem[] = [];
  const scheduled = trigger.type === 'schedule';
  const on = runsOn(trigger.type);
  const rules = new Set(ruleFieldsFor(trigger.type).map((rule) => rule.field));
  const tokens = new Set(tokensFor(trigger.type).map((token) => token.token));

  if (name.trim() === '') {
    problems.push({ stepId: null, message: 'Give the automation a name.' });
  }
  if (!teamId) {
    problems.push({ stepId: null, message: 'Choose the team it works in.' });
  }
  if (!mayUseTrigger(trigger.type, managesTeam)) {
    problems.push({
      stepId: 'trigger',
      message:
        'Only a team lead or an admin moves sprints on, so this would never run for you.',
    });
  }
  if (scheduled) {
    if (!trigger.startAt) {
      problems.push({ stepId: 'trigger', message: 'Choose when it starts.' });
    }
    const interval = trigger.interval ?? 0;
    if (!Number.isInteger(interval) || interval < 1 || interval > 1000) {
      problems.push({
        stepId: 'trigger',
        message: 'The interval must be between 1 and 1000.',
      });
    }
  }
  if (steps.length === 0) {
    problems.push({ stepId: null, message: 'Add at least one step.' });
  }

  const checkText = (
    stepId: string,
    text: string | undefined,
    what: string,
  ) => {
    for (const match of (text ?? '').matchAll(/\{\{\s*([A-Za-z.]+)\s*\}\}/g)) {
      if (!tokens.has(match[1])) {
        problems.push({
          stepId,
          message: `The ${what} uses ${match[0]}, which this trigger doesn’t have.`,
        });
      }
    }
  };

  const walk = (list: AutomationStep[], depth: number) => {
    for (const step of list) {
      const option = stepOption(step.kind);
      const problem = (message: string) =>
        problems.push({
          stepId: step.id,
          message: `${option.label}: ${message}`,
        });

      if (!stepFits(option, on)) problem(misfitMessage(on));
      if (!mayUseStep(step.kind, managesTeam)) {
        problem('only a team lead or an admin can create sprints.');
      }
      const checkSprintTo = (targets: SprintTarget[]) => {
        if (!step.sprintTo || !targets.includes(step.sprintTo)) {
          problem('choose which sprint it uses.');
        } else if (step.sprintTo === 'chosen' && !step.sprintId) {
          problem('choose the sprint.');
        }
      };

      switch (step.kind) {
        case 'condition':
          if (depth >= 5) problem('conditions can be nested 5 deep at most.');
          if (!step.rules?.length) problem('add a rule.');
          for (const rule of step.rules ?? []) {
            if (takesValue(rule.operator) && !rule.value?.trim()) {
              problem(
                `say what ${ruleField(rule.field).label.toLowerCase()} is tested against.`,
              );
            }
            if (!rules.has(rule.field)) {
              problem(
                `this trigger has no ${ruleField(rule.field).label.toLowerCase()} to test.`,
              );
            }
          }
          walk(step.yes ?? [], depth + 1);
          walk(step.no ?? [], depth + 1);
          break;
        case 'setStatus':
          if (!step.statusId) problem('choose a status.');
          break;
        case 'assign':
          if (step.assignTo === 'user' && !step.userId) {
            problem('choose whom to assign.');
          }
          break;
        case 'addTags':
        case 'removeTags':
          if (!step.tagIds?.length) problem('choose at least one tag.');
          break;
        case 'setDueDate':
          if (
            step.days !== null &&
            step.days !== undefined &&
            (!Number.isInteger(step.days) || step.days < 0 || step.days > 3650)
          ) {
            problem('the days must be a whole number from 0 to 3650.');
          }
          break;
        case 'comment':
          if (!step.text?.trim()) problem('write the comment.');
          checkText(step.id, step.text, 'comment');
          break;
        case 'createIssue':
          if (!step.title?.trim()) problem('give the issue a title.');
          if (!step.statusId) problem('choose its status.');
          if (step.subIssue && on !== 'issue') {
            problem('only an issue’s automation has an issue to put it under.');
          }
          if (step.sprintTo) checkSprintTo(sprintTargetsFor(step.kind, on));
          checkText(step.id, step.title, 'title');
          checkText(step.id, step.text, 'description');
          break;
        case 'moveToSprint':
        case 'moveUnfinished':
          checkSprintTo(sprintTargetsFor(step.kind, on));
          break;
        case 'createSprint': {
          if (!step.title?.trim()) problem('give the sprint a title.');
          const startIn = step.startIn ?? 0;
          if (!Number.isInteger(startIn) || startIn < 0 || startIn > 3650) {
            problem('it must start a whole 0 to 3650 days after the run.');
          }
          const length = step.length;
          if (
            length !== null &&
            length !== undefined &&
            (!Number.isInteger(length) || length < 1 || length > 365)
          ) {
            problem('it must last a whole 1 to 365 days.');
          }
          checkText(step.id, step.title, 'title');
          checkText(step.id, step.text, 'description');
          break;
        }
        case 'setPriority':
          break;
        default:
          step.kind satisfies never;
      }
    }
  };
  walk(steps, 0);

  return problems;
}

export function countSteps(steps: AutomationStep[]): number {
  return steps.reduce(
    (total, step) =>
      total + 1 + countSteps(step.yes ?? []) + countSteps(step.no ?? []),
    0,
  );
}

/** A starting point for a new automation, built from the workspace's own. */
export type AutomationTemplate = {
  id: string;
  name: string;
  description: string;
  trigger: TriggerType;
  build: (refs: WorkspaceRefs) => {
    trigger: AutomationTrigger;
    steps: AutomationStep[];
  };
};

function statusOfType(refs: WorkspaceRefs, type: StatusType) {
  return refs.statuses.find((status) => status.statusType === type)?.id ?? null;
}

export const automationTemplates: AutomationTemplate[] = [
  {
    id: 'assign-on-start',
    name: 'Assign whoever starts an issue',
    description:
      'An unassigned issue moved to in progress goes to the person who moved it.',
    trigger: 'issue.updated',
    build: (refs) => ({
      trigger: { type: 'issue.updated', fields: ['status'] },
      steps: [
        {
          id: newStepId(),
          kind: 'condition',
          match: 'all',
          rules: [
            {
              field: 'status',
              operator: 'is',
              value: statusOfType(refs, StatusType.InProgress),
            },
            { field: 'assignee', operator: 'isEmpty', value: null },
          ],
          yes: [
            {
              id: newStepId(),
              kind: 'assign',
              assignTo: 'triggeredBy',
              userId: null,
            },
          ],
          no: [],
        },
      ],
    }),
  },
  {
    id: 'fast-track-urgent',
    name: 'Fast-track urgent issues',
    description:
      'New issues at the top priority join the active sprint and are due in two days.',
    trigger: 'issue.created',
    build: (refs) => ({
      trigger: newTrigger('issue.created'),
      steps: [
        {
          id: newStepId(),
          kind: 'condition',
          match: 'all',
          rules: [
            {
              field: 'priority',
              operator: 'is',
              value: refs.priorityLevels[0]?.id ?? null,
            },
          ],
          yes: [
            {
              id: newStepId(),
              kind: 'moveToSprint',
              sprintTo: 'active',
              sprintId: null,
            },
            { id: newStepId(), kind: 'setDueDate', days: 2 },
          ],
          no: [],
        },
      ],
    }),
  },
  {
    id: 'reopen-on-comment',
    name: 'Reopen finished issues that get a comment',
    description:
      'A comment on a done issue usually means more to do, so it goes back to in progress.',
    trigger: 'comment.created',
    build: (refs) => ({
      trigger: newTrigger('comment.created'),
      steps: [
        {
          id: newStepId(),
          kind: 'condition',
          match: 'all',
          rules: [
            {
              field: 'status',
              operator: 'is',
              value: statusOfType(refs, StatusType.Done),
            },
          ],
          yes: [
            {
              id: newStepId(),
              kind: 'setStatus',
              statusId: statusOfType(refs, StatusType.InProgress),
            },
          ],
          no: [],
        },
      ],
    }),
  },
  {
    id: 'drop-cancelled',
    name: 'Take cancelled issues out of their sprint',
    description:
      'Cancelled work leaves the sprint, so its progress counts what is left.',
    trigger: 'issue.updated',
    build: (refs) => ({
      trigger: { type: 'issue.updated', fields: ['status'] },
      steps: [
        {
          id: newStepId(),
          kind: 'condition',
          match: 'all',
          rules: [
            {
              field: 'status',
              operator: 'is',
              value: statusOfType(refs, StatusType.Cancelled),
            },
            { field: 'sprint', operator: 'isNotEmpty', value: null },
          ],
          yes: [
            {
              id: newStepId(),
              kind: 'moveToSprint',
              sprintTo: 'none',
              sprintId: null,
            },
          ],
          no: [],
        },
      ],
    }),
  },
  {
    id: 'carry-over',
    name: 'Carry unfinished work to the next sprint',
    description:
      'When a sprint is completed, its open issues move to the next planned one.',
    trigger: 'sprint.completed',
    build: () => ({
      trigger: newTrigger('sprint.completed'),
      steps: [
        {
          id: newStepId(),
          kind: 'moveUnfinished',
          sprintTo: 'next',
          sprintId: null,
        },
      ],
    }),
  },
  {
    id: 'plan-next-sprint',
    name: 'Line up the next sprint when one starts',
    description:
      'Starting a sprint adds a two-week sprint that begins two weeks later, ready to plan.',
    trigger: 'sprint.started',
    build: (refs) => ({
      trigger: newTrigger('sprint.started'),
      steps: [
        {
          id: newStepId(),
          kind: 'createSprint',
          title: 'Sprint after {{sprint.title}}',
          text: '',
          sprintStatusId: sprintStatusOfType(refs, SprintStatusType.Planning),
          startIn: 14,
          length: 14,
        },
      ],
    }),
  },
  {
    id: 'retrospective',
    name: 'File a retrospective when a sprint ends',
    description: 'Completing a sprint opens an issue to talk over how it went.',
    trigger: 'sprint.completed',
    build: (refs) => ({
      trigger: newTrigger('sprint.completed'),
      steps: [
        {
          id: newStepId(),
          kind: 'createIssue',
          title: 'Retrospective: {{sprint.title}}',
          text: 'What went well in {{sprint.title}}, what didn’t, and what we change next time.',
          statusId:
            statusOfType(refs, StatusType.Backlog) ??
            refs.statuses[0]?.id ??
            null,
          priorityLevelId: null,
          userId: null,
          tagIds: [],
          subIssue: false,
          sprintTo: '',
          sprintId: null,
        },
      ],
    }),
  },
  {
    id: 'assign-to-creator',
    name: 'Assign new issues to whoever filed them',
    description:
      'Nobody’s issue stays unowned: unassigned ones go to their creator.',
    trigger: 'issue.created',
    build: () => ({
      trigger: newTrigger('issue.created'),
      steps: [
        {
          id: newStepId(),
          kind: 'condition',
          match: 'all',
          rules: [{ field: 'assignee', operator: 'isEmpty', value: null }],
          yes: [
            {
              id: newStepId(),
              kind: 'assign',
              assignTo: 'creator',
              userId: null,
            },
          ],
          no: [],
        },
      ],
    }),
  },
];

/** "Untitled 1", or the first number no automation's name has taken. */
export function untitledName(taken: string[]) {
  const names = new Set(taken.map((name) => name.trim().toLowerCase()));
  let number = 1;
  while (names.has(`untitled ${number}`)) number++;

  return `Untitled ${number}`;
}

export function templateById(id: string | null | undefined) {
  return automationTemplates.find((template) => template.id === id);
}

export function isActionKind(kind: StepKind): kind is ActionKind {
  return kind !== 'condition';
}
