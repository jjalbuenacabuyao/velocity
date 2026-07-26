import { ActivityField, SprintStatusType, StatusType } from '@_shared/types';
import { activityFieldIconMapping } from '../activity-field-icon-mapping';
import { priorityLevelIconMapping } from '../priority-level-icon-mapping';
import { sprintStatusIconMapping } from '../sprint-status-icon-mapping';
import { statusIconMapping } from '../status-icon-mapping';

/** Numeric members of a TypeScript numeric enum. */
function enumValues(target: Record<string, unknown>): number[] {
  return Object.values(target).filter(
    (value): value is number => typeof value === 'number',
  );
}

describe('statusIconMapping', () => {
  it('covers every StatusType', () => {
    for (const statusType of enumValues(StatusType)) {
      expect(statusIconMapping[statusType as StatusType]).toBeTruthy();
    }
  });

  it('gives each status type a distinct icon', () => {
    const icons = Object.values(statusIconMapping);

    expect(new Set(icons).size).toBe(icons.length);
  });
});

describe('sprintStatusIconMapping', () => {
  it('covers every SprintStatusType', () => {
    for (const sprintStatusType of enumValues(SprintStatusType)) {
      expect(
        sprintStatusIconMapping[sprintStatusType as SprintStatusType],
      ).toBeTruthy();
    }
  });
});

describe('activityFieldIconMapping', () => {
  it('covers every ActivityField', () => {
    // An activity arriving for an unmapped field renders a blank icon, so the
    // mapping has to keep pace with the enum.
    for (const field of enumValues(ActivityField)) {
      expect(activityFieldIconMapping[field as ActivityField]).toBeTruthy();
    }
  });

  it('has no entries beyond the enum', () => {
    expect(Object.keys(activityFieldIconMapping)).toHaveLength(
      enumValues(ActivityField).length,
    );
  });
});

describe('priorityLevelIconMapping', () => {
  it('is keyed by the icon names the priority editor offers', () => {
    expect(priorityLevelIconMapping['signal-high']).toBeTruthy();
    expect(priorityLevelIconMapping['zap']).toBeTruthy();
    expect(priorityLevelIconMapping['arrow-down']).toBeTruthy();
  });

  it('maps every key to a non-empty icon and never repeats one', () => {
    const icons = Object.values(priorityLevelIconMapping);

    expect(icons.every((icon) => icon.length > 0)).toBe(true);
    expect(new Set(icons).size).toBe(icons.length);
  });

  it('returns undefined for an unknown icon name', () => {
    expect(priorityLevelIconMapping['not-an-icon']).toBeUndefined();
  });
});
