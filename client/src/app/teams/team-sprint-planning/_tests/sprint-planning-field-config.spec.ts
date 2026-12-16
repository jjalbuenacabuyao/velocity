import {
  DEFAULT_SPRINT_PLANNING_FIELDS,
  normalizeSprintPlanningFields,
  SPRINT_PLANNING_FIELD_META,
  SPRINT_PLANNING_FIELDS,
} from '../sprint-planning-field-config';

describe('SPRINT_PLANNING_FIELDS', () => {
  it('exposes a lookup covering every field', () => {
    expect(SPRINT_PLANNING_FIELD_META.size).toBe(SPRINT_PLANNING_FIELDS.length);

    for (const field of SPRINT_PLANNING_FIELDS) {
      expect(SPRINT_PLANNING_FIELD_META.get(field.id)).toBe(field);
    }
  });

  it('derives the defaults from the registry', () => {
    expect(DEFAULT_SPRINT_PLANNING_FIELDS).toEqual(
      SPRINT_PLANNING_FIELDS.map((field) => ({
        id: field.id,
        visible: field.defaultVisible,
      })),
    );
  });

  it('hides story points by default', () => {
    expect(
      DEFAULT_SPRINT_PLANNING_FIELDS.find(
        (field) => field.id === 'storyPoints',
      ),
    ).toEqual({ id: 'storyPoints', visible: false });
  });
});

describe('normalizeSprintPlanningFields', () => {
  it('returns the defaults for non-array input', () => {
    expect(normalizeSprintPlanningFields(undefined)).toEqual(
      DEFAULT_SPRINT_PLANNING_FIELDS,
    );
    expect(normalizeSprintPlanningFields('nope')).toEqual(
      DEFAULT_SPRINT_PLANNING_FIELDS,
    );
    expect(normalizeSprintPlanningFields({})).toEqual(
      DEFAULT_SPRINT_PLANNING_FIELDS,
    );
  });

  it('keeps stored visibility', () => {
    const fields = normalizeSprintPlanningFields([
      { id: 'storyPoints', visible: true },
      { id: 'tags', visible: false },
    ]);

    expect(fields.find((field) => field.id === 'storyPoints')?.visible).toBe(
      true,
    );
    expect(fields.find((field) => field.id === 'tags')?.visible).toBe(false);
  });

  it('always emits the registry order, not the stored order', () => {
    // Unlike the issue table, planning fields are not reorderable — the stored
    // blob only carries visibility.
    const fields = normalizeSprintPlanningFields([
      { id: 'assignee', visible: true },
      { id: 'priority', visible: true },
    ]);

    expect(fields.map((field) => field.id)).toEqual(
      SPRINT_PLANNING_FIELDS.map((field) => field.id),
    );
  });

  it('ignores unknown fields and malformed entries', () => {
    const fields = normalizeSprintPlanningFields([
      { id: 'retired', visible: true },
      null,
      'junk',
      { visible: true },
    ]);

    expect(fields).toEqual(DEFAULT_SPRINT_PLANNING_FIELDS);
  });

  it('falls back to the default when visibility is not a boolean', () => {
    const fields = normalizeSprintPlanningFields([
      { id: 'storyPoints', visible: 'yes' },
    ]);

    expect(fields.find((field) => field.id === 'storyPoints')?.visible).toBe(
      false,
    );
  });

  it('is idempotent', () => {
    const once = normalizeSprintPlanningFields([
      { id: 'storyPoints', visible: true },
    ]);

    expect(normalizeSprintPlanningFields(once)).toEqual(once);
  });
});
