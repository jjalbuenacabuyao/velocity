import { computed, Injectable, signal } from '@angular/core';
import { nextControlId } from '@_shared/utils/control-id';
import {
  AutomationStep,
  AutomationTrigger,
  StepKind,
  StepResult,
} from '@_shared/types';
import {
  checkFlow,
  newStep,
  newTrigger,
  runsOn,
  WorkspaceRefs,
} from '../automation-catalog';

/** Where a list of steps hangs: the top of the flow, or a condition's branch. */
export type StepPlace = {
  parentId: string | null;
  branch: 'yes' | 'no' | null;
};

export const TOP: StepPlace = { parentId: null, branch: null };

export type Snapshot = {
  name: string;
  teamId: string | null;
  personal: boolean;
  enabled: boolean;
  trigger: AutomationTrigger;
  steps: AutomationStep[];
};

/**
 * The automation being edited, or the steps of a run being read. Each designer
 * and each run view provides its own, so each shows its own node in its drawer.
 */
@Injectable()
export class FlowDraft {
  readonly name = signal('');
  readonly teamId = signal<string | null>(null);
  readonly personal = signal(false);
  readonly enabled = signal(true);
  readonly trigger = signal<AutomationTrigger>(newTrigger('issue.created'));
  readonly steps = signal<AutomationStep[]>([]);

  /**
   * Someone who may only look sees the steps without their editors, and a run
   * shows what each step did.
   */
  readonly mode = signal<'edit' | 'view' | 'run'>('edit');
  readonly readonly = computed(() => this.mode() !== 'edit');
  readonly results = signal<Map<string, StepResult>>(new Map());

  /**
   * Whether the user runs the team. Anyone may have a personal automation, but
   * only those who do can move the team's sprints on or create one.
   */
  readonly managesTeam = signal(true);

  readonly refs = signal<WorkspaceRefs>({
    statuses: [],
    priorityLevels: [],
    sprintStatuses: [],
  });

  /** A designer and a run view can be on one page, so their ids differ. */
  readonly drawerId = nextControlId('flow-drawer');

  /** The node whose details the drawer shows: a step's id, or 'trigger'. */
  readonly selected = signal<string | null>(null);
  /** Counts the times someone chose a node, so the drawer takes the focus. */
  readonly chosen = signal(0);

  private readonly saved = signal('');

  readonly snapshot = computed<Snapshot>(() => ({
    name: this.name(),
    teamId: this.teamId(),
    personal: this.personal(),
    enabled: this.enabled(),
    trigger: this.trigger(),
    steps: this.steps(),
  }));

  readonly dirty = computed(
    () => JSON.stringify(this.snapshot()) !== this.saved(),
  );

  readonly problems = computed(() =>
    checkFlow(
      this.name(),
      this.teamId(),
      this.trigger(),
      this.steps(),
      this.managesTeam(),
    ),
  );

  readonly problemStepIds = computed(
    () => new Set(this.problems().map((problem) => problem.stepId)),
  );

  load(snapshot: Snapshot) {
    this.name.set(snapshot.name);
    this.teamId.set(snapshot.teamId);
    this.personal.set(snapshot.personal);
    this.enabled.set(snapshot.enabled);
    this.trigger.set(snapshot.trigger);
    this.steps.set(snapshot.steps);
    this.markSaved();
    this.selected.set(null);
  }

  /** What was sent is what is saved: edits made while it went stay unsaved. */
  markSaved(snapshot = this.snapshot()) {
    this.saved.set(JSON.stringify(snapshot));
  }

  /** Turning it on or off saves at once, leaving other edits unsaved. */
  markEnabledSaved(enabled: boolean) {
    this.enabled.set(enabled);
    const saved = this.saved() ? (JSON.parse(this.saved()) as Snapshot) : null;
    if (saved) this.saved.set(JSON.stringify({ ...saved, enabled }));
  }

  nodeId(id: string) {
    return `${this.drawerId}-node-${id}`;
  }

  /** Shows a node in the drawer; choosing the one shown again closes it. */
  choose(id: string) {
    if (this.selected() === id) this.selected.set(null);
    else this.open(id);
  }

  /** Shows a node in the drawer and moves the focus there. */
  open(id: string) {
    this.selected.set(id);
    this.chosen.update((count) => count + 1);
  }

  /** Shows a node without taking the focus from where it is. */
  show(id: string | null) {
    this.selected.set(id);
  }

  setTrigger(trigger: AutomationTrigger) {
    this.trigger.set(trigger);
  }

  insert(place: StepPlace, index: number, kind: StepKind) {
    const step = newStep(kind, this.refs(), runsOn(this.trigger().type));
    this.steps.update((steps) =>
      editList(steps, place, (list) => [
        ...list.slice(0, index),
        step,
        ...list.slice(index),
      ]),
    );
    this.open(step.id);

    return step;
  }

  update(id: string, patch: Partial<AutomationStep>) {
    this.steps.update((steps) =>
      mapSteps(steps, (step) =>
        step.id === id ? { ...step, ...patch } : step,
      ),
    );
  }

  remove(id: string) {
    this.steps.update((steps) => removeStep(steps, id));
    const selected = this.selected();
    if (selected && selected !== 'trigger' && !this.find(selected)) {
      this.selected.set(null);
    }
  }

  find(id: string) {
    return findStep(this.steps(), id);
  }

  /** Moves a step up or down within its own list. */
  move(id: string, by: -1 | 1) {
    this.steps.update((steps) => moveStep(steps, id, by));
  }

  siblingsOf(id: string) {
    return findList(this.steps(), id);
  }
}

function findStep(steps: AutomationStep[], id: string): AutomationStep | null {
  for (const step of steps) {
    if (step.id === id) return step;
    const found = findStep(step.yes ?? [], id) ?? findStep(step.no ?? [], id);
    if (found) return found;
  }

  return null;
}

function mapSteps(
  steps: AutomationStep[],
  fn: (step: AutomationStep) => AutomationStep,
): AutomationStep[] {
  return steps.map((step) => {
    const mapped = fn(step);
    if (mapped.kind !== 'condition') return mapped;

    return {
      ...mapped,
      yes: mapSteps(mapped.yes ?? [], fn),
      no: mapSteps(mapped.no ?? [], fn),
    };
  });
}

function editList(
  steps: AutomationStep[],
  place: StepPlace,
  edit: (list: AutomationStep[]) => AutomationStep[],
): AutomationStep[] {
  if (place.parentId === null) return edit(steps);

  return mapSteps(steps, (step) => {
    if (step.id !== place.parentId || !place.branch) return step;

    return { ...step, [place.branch]: edit(step[place.branch] ?? []) };
  });
}

function removeStep(steps: AutomationStep[], id: string): AutomationStep[] {
  return steps
    .filter((step) => step.id !== id)
    .map((step) =>
      step.kind === 'condition'
        ? {
            ...step,
            yes: removeStep(step.yes ?? [], id),
            no: removeStep(step.no ?? [], id),
          }
        : step,
    );
}

function moveStep(
  steps: AutomationStep[],
  id: string,
  by: -1 | 1,
): AutomationStep[] {
  const index = steps.findIndex((step) => step.id === id);
  if (index !== -1) {
    const target = index + by;
    if (target < 0 || target >= steps.length) return steps;
    const next = [...steps];
    [next[index], next[target]] = [next[target], next[index]];

    return next;
  }

  return steps.map((step) =>
    step.kind === 'condition'
      ? {
          ...step,
          yes: moveStep(step.yes ?? [], id, by),
          no: moveStep(step.no ?? [], id, by),
        }
      : step,
  );
}

function findList(
  steps: AutomationStep[],
  id: string,
): AutomationStep[] | null {
  if (steps.some((step) => step.id === id)) return steps;
  for (const step of steps) {
    const found = findList(step.yes ?? [], id) ?? findList(step.no ?? [], id);
    if (found) return found;
  }

  return null;
}
