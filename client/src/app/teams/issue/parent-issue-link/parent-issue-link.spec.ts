import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { IssueQuery } from '@core/queries';
import { Issue } from '@_shared/types';
import { query } from '@testing/dom';
import { makeIssue } from '@testing/fixtures';
import { makeTestQueryClient, provideTestQuery } from '@testing/query';
import { ParentIssueLink } from './parent-issue-link';

describe('ParentIssueLink', () => {
  let fixture: ComponentFixture<ParentIssueLink>;
  let client: QueryClient;
  let http: HttpTestingController;

  const parent = makeIssue({
    id: 'parent-1',
    issueKey: 'VEL-7',
    // Deliberately a different team from the child, so the spec can tell whose
    // route the link is built from.
    teamId: 'team-parent',
    workspaceId: 'workspace-1',
  });

  const child = (over: Partial<Issue> = {}) =>
    makeIssue({
      id: 'child-1',
      issueKey: 'VEL-42',
      parentIssueId: 'parent-1',
      teamId: 'team-child',
      workspaceId: 'workspace-1',
      ...over,
    });

  /**
   * Renders the component for `issue`. Seeding the parent into the cache stands
   * in for a resolved query; passing `null` leaves the query pending, which is
   * how the loading state is exercised.
   */
  async function render(issue: Issue, cachedParent: Issue | null = parent) {
    client = makeTestQueryClient();
    TestBed.configureTestingModule({
      imports: [ParentIssueLink],
      providers: [provideTestQuery(client)],
    });

    if (cachedParent) {
      client.setQueryData(
        TestBed.inject(IssueQuery).keys.issue(cachedParent.id),
        cachedParent,
      );
    }

    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ParentIssueLink);
    fixture.componentRef.setInput('issue', issue);
    await fixture.whenStable();
  }

  /** Host text with runs of whitespace collapsed — the label is laid out as
   *  flex items, so the raw textContent is full of newlines and indentation. */
  function label(): string {
    return (fixture.nativeElement as HTMLElement).textContent!
      .replace(/\s+/g, ' ')
      .trim();
  }

  it('should create', async () => {
    await render(child());

    expect(fixture.componentInstance).toBeTruthy();
  });

  it('names the parent issue by its key', async () => {
    await render(child());

    expect(label()).toBe('Subtask of VEL-7');
  });

  it('links the key to the parent issue', async () => {
    await render(child());

    expect(query<HTMLAnchorElement>(fixture, 'a')?.getAttribute('href')).toBe(
      '/workspaces/workspace-1/teams/team-parent/issues/parent-1',
    );
  });

  it("builds the route from the parent's team, not the child's", async () => {
    // The two live in different teams; using the child's would 404.
    await render(child({ teamId: 'team-child' }));

    const href = query<HTMLAnchorElement>(fixture, 'a')?.getAttribute('href');
    expect(href).toContain('/teams/team-parent/');
    expect(href).not.toContain('team-child');
  });

  it('shows the icon alongside the label', async () => {
    await render(child());

    expect(query(fixture, 'ng-icon svg')).toBeTruthy();
  });

  it('renders nothing at all for a top-level issue', async () => {
    await render(child({ parentIssueId: null }));

    expect(label()).toBe('');
    expect(query(fixture, 'a')).toBeNull();
    expect(query(fixture, 'ng-icon')).toBeNull();
  });

  it('does not fetch anything for a top-level issue', async () => {
    // The query is disabled rather than fired-and-ignored, so every top-level
    // issue page is spared a pointless request.
    await render(child({ parentIssueId: null }), null);

    http.verify();
  });

  it('fetches the parent by id, scoped to the issue workspace', async () => {
    await render(child(), null);

    const request = http.expectOne(
      '/api/workspaces/workspace-1/issues/parent-1',
    );
    expect(request.request.method).toBe('GET');
  });

  it('keeps the label and holds a placeholder while the parent loads', async () => {
    await render(child(), null);

    expect(label()).toBe('Subtask of');
    expect(query(fixture, 'hlm-skeleton')).toBeTruthy();
    expect(query(fixture, 'a')).toBeNull();
  });

  it('appears once the issue gains a parent', async () => {
    await render(child({ parentIssueId: null }));
    expect(label()).toBe('');

    fixture.componentRef.setInput('issue', child());
    await fixture.whenStable();

    expect(label()).toBe('Subtask of VEL-7');
  });

  it('disappears once the issue is detached from its parent', async () => {
    await render(child());
    expect(label()).toBe('Subtask of VEL-7');

    fixture.componentRef.setInput('issue', child({ parentIssueId: null }));
    await fixture.whenStable();

    expect(label()).toBe('');
    expect(query(fixture, 'a')).toBeNull();
  });

  it('follows a reparented issue to its new parent', async () => {
    const newParent = makeIssue({
      id: 'parent-2',
      issueKey: 'VEL-9',
      teamId: 'team-parent',
      workspaceId: 'workspace-1',
    });
    await render(child());
    client.setQueryData(
      TestBed.inject(IssueQuery).keys.issue(newParent.id),
      newParent,
    );

    fixture.componentRef.setInput('issue', child({ parentIssueId: 'parent-2' }));
    await fixture.whenStable();

    expect(label()).toBe('Subtask of VEL-9');
    expect(query<HTMLAnchorElement>(fixture, 'a')?.getAttribute('href')).toBe(
      '/workspaces/workspace-1/teams/team-parent/issues/parent-2',
    );
  });
});
