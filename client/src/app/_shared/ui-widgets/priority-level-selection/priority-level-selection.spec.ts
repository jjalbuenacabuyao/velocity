import { ComponentFixture, TestBed } from '@angular/core/testing';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { PriorityLevelQuery } from '@core/queries/priority-level-query';
import { PriorityLevel } from '@_shared/types';
import { priorityLevelIconMapping } from '@_shared/utils';
import { makePriorityLevel } from '@testing/fixtures';
import { makeTestQueryClient, provideTestQuery } from '@testing/query';
import { provideRouteParams } from '@testing/route';
import { PriorityLevelSelection } from './priority-level-selection';

describe('PriorityLevelSelection', () => {
  let component: PriorityLevelSelection;
  let fixture: ComponentFixture<PriorityLevelSelection>;
  let client: QueryClient;

  const low = makePriorityLevel({ id: 'p-low', name: 'Low', order: 'z' });
  const high = makePriorityLevel({
    id: 'p-high',
    name: 'High',
    order: 'a',
    icon: 'signal-high',
  });

  async function render(levels: PriorityLevel[] = [low, high]) {
    client = makeTestQueryClient();
    TestBed.configureTestingModule({
      imports: [PriorityLevelSelection],
      providers: [
        provideTestQuery(client),
        provideRouteParams({ workspaceId: 'w1' }),
      ],
    });

    client.setQueryData(
      TestBed.inject(PriorityLevelQuery).keys.workspacePriorityLevels('w1'),
      levels,
    );

    fixture = TestBed.createComponent(PriorityLevelSelection);
    component = fixture.componentInstance;
    await fixture.whenStable();
  }

  it('should create', async () => {
    await render();

    expect(component).toBeTruthy();
  });

  it('orders levels by their configured order, not by arrival', async () => {
    await render();

    expect(component.orderedPriorityLevels()?.map((level) => level.id)).toEqual(
      ['p-high', 'p-low'],
    );
  });

  it('starts with no priority', async () => {
    await render();

    expect(component.selectedPriority()).toBeNull();
    expect(component.value()).toBeNull();
  });

  it('resolves the supplied id', async () => {
    await render();
    fixture.componentRef.setInput('priorityLevelId', 'p-high');
    await fixture.whenStable();

    expect(component.selectedPriority()?.id).toBe('p-high');
    expect(component.value()).toBe('p-high');
  });

  it('stays empty for an id that no longer exists', async () => {
    await render();
    fixture.componentRef.setInput('priorityLevelId', 'p-deleted');
    await fixture.whenStable();

    expect(component.selectedPriority()).toBeNull();
  });

  it('clears when the id is removed', async () => {
    await render();
    fixture.componentRef.setInput('priorityLevelId', 'p-high');
    await fixture.whenStable();

    fixture.componentRef.setInput('priorityLevelId', null);
    await fixture.whenStable();

    expect(component.selectedPriority()).toBeNull();
  });

  it('emits the id when the user picks a level, and null when clearing', async () => {
    await render();
    const emitted: (string | null)[] = [];
    component.priorityLevelIdChanged.subscribe((id) => emitted.push(id));

    component.selectPriority(high);
    component.selectPriority(null);
    await fixture.whenStable();

    expect(emitted).toEqual(['p-high', null]);
  });

  it('does not emit when the parent pushes a value', async () => {
    await render();
    const emitted: (string | null)[] = [];
    component.priorityLevelIdChanged.subscribe((id) => emitted.push(id));

    fixture.componentRef.setInput('priorityLevelId', 'p-high');
    await fixture.whenStable();

    expect(emitted).toEqual([]);
  });

  describe('getIcon', () => {
    it('resolves a configured icon name', async () => {
      await render();

      expect(component.getIcon('signal-high')).toBe(
        priorityLevelIconMapping['signal-high'],
      );
    });

    it('falls back to the neutral chevrons for an unknown or empty name', async () => {
      // Priority icons are user-configurable, so a stale name must not render
      // as a blank space.
      await render();
      const fallback = component.getIcon('');

      expect(fallback).toBeTruthy();
      expect(component.getIcon('not-an-icon')).toBe(fallback);
    });
  });
});
