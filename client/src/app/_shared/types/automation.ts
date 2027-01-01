/**
 * An automation of a team: a trigger, then steps — actions, and conditions
 * that branch into more of them. It acts as `actor`, whoever saved it last. A
 * `personal` one is the actor's alone: nobody else is sent it.
 */
export type TriggerType =
  | 'issue.created'
  | 'issue.updated'
  | 'comment.created'
  | 'sprint.planned'
  | 'sprint.started'
  | 'sprint.completed'
  | 'schedule';

/** What a run acts on: the issue or sprint that set it off, or nothing. */
export type RunsOn = 'issue' | 'sprint' | 'nothing';

export type TriggerField =
  | 'title'
  | 'description'
  | 'status'
  | 'assignee'
  | 'priority'
  | 'startDate'
  | 'dueDate'
  | 'project'
  | 'sprint'
  | 'tags';

export type ScheduleFrequency = 'hour' | 'day' | 'week' | 'month';

export type AutomationTrigger = {
  type: TriggerType;
  /** For `issue.updated`: only changes to these. Empty means any change. */
  fields?: TriggerField[];
  frequency?: ScheduleFrequency;
  interval?: number;
  startAt?: string;
};

export type RuleField =
  | 'status'
  | 'priority'
  | 'assignee'
  | 'tags'
  | 'title'
  | 'project'
  | 'sprint'
  | 'dueDate'
  | 'comment'
  | 'triggeredBy'
  | 'sprintTitle';

export type RuleOperator =
  | 'is'
  | 'isNot'
  | 'isEmpty'
  | 'isNotEmpty'
  | 'contains'
  | 'notContains'
  | 'isOverdue';

export type ConditionRule = {
  field: RuleField;
  operator: RuleOperator;
  value: string | null;
};

export type ActionKind =
  | 'setStatus'
  | 'setPriority'
  | 'assign'
  | 'addTags'
  | 'removeTags'
  | 'setDueDate'
  | 'comment'
  | 'createIssue'
  | 'moveToSprint'
  | 'moveUnfinished'
  | 'createSprint';

export type StepKind = 'condition' | ActionKind;

export type AssignTo = 'user' | 'creator' | 'triggeredBy' | 'nobody';

/**
 * Which sprint a step uses: the team's active one, the next one planned, one
 * chosen, the one that set the run off, or none (the backlog).
 */
export type SprintTarget = 'active' | 'next' | 'chosen' | 'trigger' | 'none';

/** One shape for every kind; each uses only the fields it needs. */
export type AutomationStep = {
  id: string;
  kind: StepKind;
  match?: 'all' | 'any';
  rules?: ConditionRule[];
  yes?: AutomationStep[];
  no?: AutomationStep[];
  statusId?: string | null;
  priorityLevelId?: string | null;
  assignTo?: AssignTo;
  userId?: string | null;
  tagIds?: string[];
  days?: number | null;
  text?: string;
  title?: string;
  subIssue?: boolean;
  sprintTo?: SprintTarget | '';
  sprintId?: string | null;
  sprintStatusId?: string | null;
  /** A new sprint's days from the run to its start. */
  startIn?: number | null;
  /** A new sprint's days from its start to its end. */
  length?: number | null;
};

export type RunStatus = 'succeeded' | 'failed' | 'skipped';

export type AutomationActor = {
  id: string;
  firstName: string;
  lastName: string;
  thumbnail: string | null;
};

export type Automation = {
  id: string;
  workspaceId: string;
  teamId: string;
  actorId: string | null;
  actor: AutomationActor | null;
  personal: boolean;
  name: string;
  enabled: boolean;
  trigger: AutomationTrigger;
  steps: AutomationStep[];
  nextRunAt: string | null;
  canEdit: boolean;
  lastRun: { id: string; status: RunStatus; startedAt: string } | null;
  createdAt: string;
  updatedAt: string;
};

export type CreateAutomationRequest = Pick<
  Automation,
  'name' | 'teamId' | 'personal' | 'enabled' | 'trigger' | 'steps'
>;

export type UpdateAutomationRequest = Partial<CreateAutomationRequest>;

/** What a test run acts on: an issue or a sprint, or nothing for a schedule. */
export type TestSubject = { issueId?: string; sprintId?: string };

export type StepResult = {
  stepId: string;
  status: RunStatus;
  branch?: 'yes' | 'no';
  message?: string;
  durationMs: number;
};

export type AutomationRun = {
  id: string;
  automationId: string;
  issueId: string | null;
  issue: {
    id: string;
    teamId: string;
    issueKey: string;
    title: string;
  } | null;
  sprintId: string | null;
  sprint: { id: string; teamId: string; title: string } | null;
  source: 'event' | 'schedule' | 'test';
  status: RunStatus;
  error: string;
  trigger: AutomationTrigger;
  steps: AutomationStep[];
  results: StepResult[];
  startedAt: string;
  finishedAt: string;
};
