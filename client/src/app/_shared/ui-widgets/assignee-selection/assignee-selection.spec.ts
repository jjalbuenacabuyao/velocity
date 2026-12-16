import { ComponentFixture, TestBed } from '@angular/core/testing';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { UserQuery } from '@core/queries/user-query';
import { User } from '@_shared/types';
import { makeUser } from '@testing/fixtures';
import { makeTestQueryClient, provideTestQuery } from '@testing/query';
import { provideRouteParams } from '@testing/route';
import { AssigneeSelection } from './assignee-selection';

describe('AssigneeSelection', () => {
  let component: AssigneeSelection;
  let fixture: ComponentFixture<AssigneeSelection>;
  let client: QueryClient;

  const ada = makeUser({ id: 'u-ada', firstName: 'Ada', lastName: 'Lovelace' });
  const zoe = makeUser({ id: 'u-zoe', firstName: 'Zoe', lastName: 'Zimmer' });

  async function render(members: User[] = [ada, zoe]) {
    client = makeTestQueryClient();
    TestBed.configureTestingModule({
      imports: [AssigneeSelection],
      providers: [
        provideTestQuery(client),
        provideRouteParams({ workspaceId: 'w1' }),
      ],
    });

    client.setQueryData(
      TestBed.inject(UserQuery).keys.workspaceMembers('w1'),
      members,
    );

    fixture = TestBed.createComponent(AssigneeSelection);
    component = fixture.componentInstance;
    await fixture.whenStable();
  }

  it('should create', async () => {
    await render();

    expect(component).toBeTruthy();
  });

  it('starts unassigned', async () => {
    // Unlike status, an issue may legitimately have no assignee.
    await render();

    expect(component.selectedMember()).toBeNull();
    expect(component.value()).toBeNull();
  });

  it('resolves the supplied id against the workspace members', async () => {
    await render();
    fixture.componentRef.setInput('assigneeId', 'u-zoe');
    await fixture.whenStable();

    expect(component.selectedMember()?.id).toBe('u-zoe');
    expect(component.value()).toBe('u-zoe');
  });

  it('stays empty for an id that is not a member', async () => {
    await render();
    fixture.componentRef.setInput('assigneeId', 'u-stranger');
    await fixture.whenStable();

    expect(component.selectedMember()).toBeNull();
  });

  it('clears back to unassigned when the id is removed', async () => {
    await render();
    fixture.componentRef.setInput('assigneeId', 'u-ada');
    await fixture.whenStable();

    fixture.componentRef.setInput('assigneeId', null);
    await fixture.whenStable();

    expect(component.selectedMember()).toBeNull();
    expect(component.value()).toBeNull();
  });

  it('emits the id when the user picks a member', async () => {
    await render();
    const emitted: (string | null)[] = [];
    component.memberIdChanged.subscribe((id) => emitted.push(id));

    component.selectMember(ada);
    await fixture.whenStable();

    expect(emitted).toEqual(['u-ada']);
    expect(component.value()).toBe('u-ada');
  });

  it('emits null when the user clears the assignee', async () => {
    await render();
    component.selectMember(ada);
    const emitted: (string | null)[] = [];
    component.memberIdChanged.subscribe((id) => emitted.push(id));

    component.selectMember(null);
    await fixture.whenStable();

    expect(emitted).toEqual([null]);
    expect(component.selectedMember()).toBeNull();
  });

  it('does not emit when the parent pushes a value', async () => {
    await render();
    const emitted: (string | null)[] = [];
    component.memberIdChanged.subscribe((id) => emitted.push(id));

    fixture.componentRef.setInput('assigneeId', 'u-ada');
    await fixture.whenStable();

    expect(emitted).toEqual([]);
  });

  it('exposes the member list for the dropdown', async () => {
    await render();

    expect(component.members()?.map((member) => member.id)).toEqual([
      'u-ada',
      'u-zoe',
    ]);
  });
});
