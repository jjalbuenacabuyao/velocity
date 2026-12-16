import { ComponentFixture, TestBed } from '@angular/core/testing';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { StatusQuery } from '@core/queries/status-query';
import { Status, StatusType } from '@_shared/types';
import { makeStatus } from '@testing/fixtures';
import { makeTestQueryClient, provideTestQuery } from '@testing/query';
import { provideRouteParams } from '@testing/route';
import { StatusSelection } from './status-selection';

describe('StatusSelection', () => {
  let component: StatusSelection;
  let fixture: ComponentFixture<StatusSelection>;
  let client: QueryClient;

  // Declared out of display order so the sort is observable.
  const done = makeStatus({
    id: 's-done',
    name: 'Done',
    statusType: StatusType.Done,
    order: 'a',
  });
  const todo = makeStatus({
    id: 's-todo',
    name: 'Todo',
    statusType: StatusType.Backlog,
    order: 'm',
  });
  const backlog = makeStatus({
    id: 's-backlog',
    name: 'Backlog',
    statusType: StatusType.Backlog,
    order: 'd',
  });

  async function render(statuses: Status[] = [done, todo, backlog]) {
    client = makeTestQueryClient();
    TestBed.configureTestingModule({
      imports: [StatusSelection],
      providers: [
        provideTestQuery(client),
        provideRouteParams({ workspaceId: 'w1' }),
      ],
    });

    client.setQueryData(
      TestBed.inject(StatusQuery).keys.workspaceStatuses('w1'),
      statuses,
    );

    fixture = TestBed.createComponent(StatusSelection);
    component = fixture.componentInstance;
    await fixture.whenStable();
  }

  it('should create', async () => {
    await render();

    expect(component).toBeTruthy();
  });

  it('orders statuses by type, then by their manual order', async () => {
    await render();

    expect(component.orderedStatuses()?.map((status) => status.id)).toEqual([
      's-backlog',
      's-todo',
      's-done',
    ]);
  });

  it('defaults to the first status when none is supplied', async () => {
    // A new issue has no status yet, so the leftmost column is the sensible
    // default rather than leaving the control blank.
    await render();

    expect(component.selectedStatus()?.id).toBe('s-backlog');
    expect(component.value()).toBe('s-backlog');
  });

  it('adopts the status supplied by the parent', async () => {
    await render();
    fixture.componentRef.setInput('statusId', 's-done');
    await fixture.whenStable();

    expect(component.selectedStatus()?.id).toBe('s-done');
    expect(component.value()).toBe('s-done');
  });

  it('falls back to the first status for an id that no longer exists', async () => {
    await render();
    fixture.componentRef.setInput('statusId', 's-deleted');
    await fixture.whenStable();

    expect(component.selectedStatus()?.id).toBe('s-backlog');
  });

  it('selects nothing when the workspace has no statuses', async () => {
    await render([]);

    expect(component.selectedStatus()).toBeNull();
  });

  it('emits the id when the user picks a status', async () => {
    await render();
    const emitted: string[] = [];
    component.statusIdChanged.subscribe((id) => emitted.push(id));

    component.selectStatus(done);
    await fixture.whenStable();

    expect(emitted).toEqual(['s-done']);
    expect(component.value()).toBe('s-done');
  });

  it('ignores an empty selection — a status is mandatory', async () => {
    await render();
    const emitted: string[] = [];
    component.statusIdChanged.subscribe((id) => emitted.push(id));

    component.selectStatus(null);
    component.selectStatus(undefined);
    await fixture.whenStable();

    expect(emitted).toEqual([]);
    expect(component.selectedStatus()?.id).toBe('s-backlog');
  });

  it('does not emit when the parent pushes a value', async () => {
    await render();
    const emitted: string[] = [];
    component.statusIdChanged.subscribe((id) => emitted.push(id));

    fixture.componentRef.setInput('statusId', 's-done');
    await fixture.whenStable();

    expect(emitted).toEqual([]);
  });

  it('maps each status type to its own icon', async () => {
    await render();

    expect(component.getIcon(StatusType.Done)).not.toBe(
      component.getIcon(StatusType.Backlog),
    );
    expect(component.getIcon(StatusType.Backlog)).toBeTruthy();
  });

  it('falls back to a neutral icon for an unknown status type', async () => {
    await render();

    expect(component.getIcon(99 as StatusType)).toBeTruthy();
  });
});
