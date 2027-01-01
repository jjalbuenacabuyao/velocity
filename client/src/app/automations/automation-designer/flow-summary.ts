import { DateTime } from 'luxon';
import { AutomationStep, AutomationTrigger } from '@_shared/types';
import {
  frequencyOptions,
  operatorLabels,
  ruleField,
  runsOn,
  takesValue,
  triggerFieldOptions,
} from '../automation-catalog';
import { WorkspaceRefLookups } from '../workspace-refs';

/** One line saying what starts the automation, for its node. */
export function triggerSummary(
  trigger: AutomationTrigger,
  teamName: string | null,
  personal = false,
): string {
  const summary = summaryOf(trigger, teamName ?? 'the team');
  if (!personal) return summary;

  switch (runsOn(trigger.type)) {
    case 'issue':
      return `${summary}, by you or assigned to you`;
    case 'sprint':
      return `${summary}, by you`;
    default:
      return summary;
  }
}

function summaryOf(trigger: AutomationTrigger, team: string): string {
  switch (trigger.type) {
    case 'issue.created':
      return `A new issue in ${team}`;
    case 'issue.updated': {
      const fields = (trigger.fields ?? []).map(
        (field) =>
          triggerFieldOptions.find((option) => option.value === field)?.label,
      );

      return fields.length
        ? `${fields.join(', ')} changes on an issue in ${team}`
        : `Any change to an issue in ${team}`;
    }
    case 'comment.created':
      return `A comment on an issue in ${team}`;
    case 'sprint.planned':
      return `A sprint in ${team} is ready to plan`;
    case 'sprint.started':
      return `A sprint in ${team} starts`;
    case 'sprint.completed':
      return `A sprint in ${team} is completed`;
    case 'schedule': {
      const interval = trigger.interval ?? 1;
      const unit = (
        frequencyOptions.find(
          (option) => option.value === (trigger.frequency ?? 'day'),
        )?.label ?? ''
      ).toLowerCase();
      const start = trigger.startAt
        ? DateTime.fromISO(trigger.startAt).toFormat('ccc, LLL d, HH:mm')
        : '';

      return `Every ${interval === 1 ? unit : `${interval} ${unit}s`}${
        start ? ` from ${start}` : ''
      }`;
    }
    default:
      return trigger.type satisfies never;
  }
}

/** One line saying what a step does, for its node. */
export function stepSummary(
  step: AutomationStep,
  l: WorkspaceRefLookups,
): string {
  const names = (ids: string[] | undefined) =>
    (ids ?? []).map((id) => l.tagName(id)).join(', ') || 'no tags chosen';
  const sprintTarget = () => {
    switch (step.sprintTo) {
      case 'active':
        return 'the active sprint';
      case 'next':
        return 'the next planned sprint';
      case 'chosen':
        return step.sprintId
          ? `“${l.sprintName(step.sprintId)}”`
          : 'a sprint, once chosen';
      case 'trigger':
        return 'the sprint that set this off';
      case 'none':
        return 'the backlog';
      default:
        return 'a sprint, once chosen';
    }
  };

  switch (step.kind) {
    case 'condition': {
      const joiner = step.match === 'any' ? ' or ' : ' and ';

      return (step.rules ?? [])
        .map((rule) => {
          const option = ruleField(rule.field);
          const operator = operatorLabels[rule.operator];
          if (!takesValue(rule.operator)) return `${option.label} ${operator}`;
          const value =
            option.value === 'status'
              ? l.statusName(rule.value)
              : option.value === 'priority'
                ? l.priorityName(rule.value)
                : option.value === 'member'
                  ? l.memberName(rule.value)
                  : option.value === 'tag'
                    ? l.tagName(rule.value)
                    : `“${rule.value ?? ''}”`;

          return `${option.label} ${operator} ${value ?? '…'}`;
        })
        .join(joiner);
    }
    case 'setStatus':
      return `Status → ${l.statusName(step.statusId) ?? 'choose one'}`;
    case 'setPriority':
      return step.priorityLevelId
        ? `Priority → ${l.priorityName(step.priorityLevelId)}`
        : 'Clear the priority';
    case 'assign':
      switch (step.assignTo) {
        case 'user':
          return `To ${l.memberName(step.userId) ?? 'someone'}`;
        case 'triggeredBy':
          return 'To whoever triggered it';
        case 'nobody':
          return 'Unassign it';
        default:
          return 'To whoever created it';
      }
    case 'addTags':
      return `Add ${names(step.tagIds)}`;
    case 'removeTags':
      return `Remove ${names(step.tagIds)}`;
    case 'setDueDate':
      return step.days === null || step.days === undefined
        ? 'Clear the due date'
        : step.days === 0
          ? 'Due the day it runs'
          : `Due ${step.days} day${step.days === 1 ? '' : 's'} after it runs`;
    case 'comment':
      return step.text?.trim() || 'Write the comment';
    case 'createIssue':
      return step.title?.trim() || 'Give it a title';
    case 'moveToSprint':
    case 'moveUnfinished':
      return `To ${sprintTarget()}`;
    case 'createSprint': {
      const length = step.length ? `, ${step.length} days long` : '';
      const start = step.startIn
        ? `Starts ${step.startIn} day${step.startIn === 1 ? '' : 's'} after it runs`
        : 'Starts the day it runs';

      return step.title?.trim()
        ? `${step.title.trim()} · ${start.toLowerCase()}${length}`
        : 'Give it a title';
    }
    default:
      return step.kind satisfies never;
  }
}
