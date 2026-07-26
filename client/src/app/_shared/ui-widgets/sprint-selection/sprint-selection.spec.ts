import { ComponentFixture, TestBed } from '@angular/core/testing';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { SprintQuery } from '@core/queries/sprint-query';
import { Sprint } from '@_shared/types';
import { makeSprint } from '@testing/fixtures';
import { makeTestQueryClient, provideTestQuery } from '@testing/query';
import { provideRouteParams } from '@testing/route';
import { SprintSelection } from './sprint-selection';

describe('SprintSelection', () => {
  let component: SprintSelection;
  let fixture: ComponentFixture<SprintSelection>;
  let client: QueryClient;

  const one = makeSprint({ id: 'sp-1', title: 'Sprint 1', teamId: 't1' });
  const two = makeSprint({ id: 'sp-2', title: 'Sprint 2', teamId: 't1' });

  async function render(options: { teamId?: string; sprints?: Sprint[] } = {}) {
    const teamId = options.teamId ?? 't1';
    client = makeTestQueryClient();
    TestBed.configureTestingModule({
      imports: [SprintSelection],
      providers: [
        provideTestQuery(client),
        provideRouteParams({ workspaceId: 'w1', teamId: 't1' }),
      ],
    });

    client.setQueryData(
      TestBed.inject(SprintQuery).keys.teamSprints('w1', teamId),
      options.sprints ?? [one, two],
    );

    fixture = TestBed.createComponent(SprintSelection);
    component = fixture.componentInstance;
    await fixture.whenStable();
  }

  it('should create', async () => {
    await render();

    expect(component).toBeTruthy();
  });

  it('reads sprints for the team in the route by default', async () => {
    await render();

    expect(component.sprints()?.map((sprint) => sprint.id)).toEqual([
      'sp-1',
      'sp-2',
    ]);
  });

  it('prefers an explicit team over the route', async () => {
    // The new-issue dialog can target a different team than the page it opened
    // from, so the input has to win.
    await render({ teamId: 't2', sprints: [makeSprint({ id: 'sp-9' })] });
    fixture.componentRef.setInput('teamId', 't2');
    await fixture.whenStable();

    expect(component.sprints()?.map((sprint) => sprint.id)).toEqual(['sp-9']);
  });

  it('starts with no sprint', async () => {
    await render();

    expect(component.selectedSprint()).toBeNull();
    expect(component.value()).toBeNull();
  });

  it('resolves the supplied id', async () => {
    await render();
    fixture.componentRef.setInput('sprintId', 'sp-2');
    await fixture.whenStable();

    expect(component.selectedSprint()?.id).toBe('sp-2');
    expect(component.value()).toBe('sp-2');
  });

  it('stays empty for a sprint that is not in the team', async () => {
    await render();
    fixture.componentRef.setInput('sprintId', 'sp-other');
    await fixture.whenStable();

    expect(component.selectedSprint()).toBeNull();
  });

  it('clears when the id is removed', async () => {
    await render();
    fixture.componentRef.setInput('sprintId', 'sp-1');
    await fixture.whenStable();

    fixture.componentRef.setInput('sprintId', null);
    await fixture.whenStable();

    expect(component.selectedSprint()).toBeNull();
  });

  it('emits the id when the user picks a sprint, and null when clearing', async () => {
    await render();
    const emitted: (string | null)[] = [];
    component.sprintIdChanged.subscribe((id) => emitted.push(id));

    component.selectSprint(two);
    component.selectSprint(null);
    await fixture.whenStable();

    expect(emitted).toEqual(['sp-2', null]);
  });

  it('does not emit when the parent pushes a value', async () => {
    await render();
    const emitted: (string | null)[] = [];
    component.sprintIdChanged.subscribe((id) => emitted.push(id));

    fixture.componentRef.setInput('sprintId', 'sp-1');
    await fixture.whenStable();

    expect(emitted).toEqual([]);
  });
});
