export type SprintPlanningFieldId =
  | 'priority'
  | 'status'
  | 'issueKey'
  | 'title'
  | 'storyPoints'
  | 'tags'
  | 'assignee';

export type SprintPlanningFieldConfig = {
  id: SprintPlanningFieldId;
  visible: boolean;
};

// Registry of every configurable row field, in its default display order.
// `normalizeSprintPlanningFields` reconciles a persisted config against this
// list, so adding/removing a field here migrates existing stored settings
// automatically (same convention as `ISSUE_TABLE_COLUMNS`).
export const SPRINT_PLANNING_FIELDS: {
  id: SprintPlanningFieldId;
  label: string;
  defaultVisible: boolean;
}[] = [
  { id: 'priority', label: 'Priority', defaultVisible: true },
  { id: 'status', label: 'Status', defaultVisible: true },
  { id: 'issueKey', label: 'Issue code', defaultVisible: true },
  { id: 'title', label: 'Title', defaultVisible: true },
  // Opt-in: the sprint capacity bar already shows the story-point total, so
  // per-row points are only worth an extra widget when explicitly asked for.
  { id: 'storyPoints', label: 'Story points', defaultVisible: false },
  { id: 'tags', label: 'Tags', defaultVisible: true },
  { id: 'assignee', label: 'Assignee', defaultVisible: true },
];

export const SPRINT_PLANNING_FIELD_META = new Map(
  SPRINT_PLANNING_FIELDS.map((field) => [field.id, field]),
);

export const DEFAULT_SPRINT_PLANNING_FIELDS: SprintPlanningFieldConfig[] =
  SPRINT_PLANNING_FIELDS.map((field) => ({
    id: field.id,
    visible: field.defaultVisible,
  }));

export function normalizeSprintPlanningFields(
  value: unknown,
): SprintPlanningFieldConfig[] {
  const stored = Array.isArray(value)
    ? (value as Partial<SprintPlanningFieldConfig>[])
    : [];

  const byId = new Map(
    stored
      .filter(
        (field) =>
          field && SPRINT_PLANNING_FIELD_META.has(field.id as SprintPlanningFieldId),
      )
      .map((field) => [field.id as SprintPlanningFieldId, field]),
  );

  const normalized: SprintPlanningFieldConfig[] = [];

  for (const meta of SPRINT_PLANNING_FIELDS) {
    const stored = byId.get(meta.id);
    normalized.push({
      id: meta.id,
      visible:
        typeof stored?.visible === 'boolean' ? stored.visible : meta.defaultVisible,
    });
  }

  return normalized;
}
