import { ComponentFixture, TestBed } from '@angular/core/testing';
import { QueryClient } from '@tanstack/angular-query-experimental';
import {
  CurrentUserQuery,
  PageQuery,
  TeamQuery,
  UserQuery,
} from '@core/queries';
import { PageSummary, TeamRole } from '@_shared/types';
import { queryAll, textsOf, typeInto } from '@testing/dom';
import { makePageSummary, makeUser } from '@testing/fixtures';
import { makeTestQueryClient, provideTestQuery } from '@testing/query';
import { provideRouteParams } from '@testing/route';
import { freezeClock } from '@testing/time';
import { Pages } from './pages';

describe('Pages', () => {
  const ME = 'user-me';

  let fixture: ComponentFixture<Pages>;
  let component: Pages;
  let client: QueryClient;

  const roadmap = makePageSummary({
    id: 'p1',
    title: 'Roadmap',
    createdById: ME,
  });
  const notes = makePageSummary({
    id: 'p2',
    title: 'Meeting notes',
    createdById: 'user-other',
  });

  /**
   * Renders the list for one scope. `teamId` on the route is the only thing
   * that distinguishes a team's pages from the workspace's, so every spec that
   * cares about scope goes through here.
   */
  async function render(
    options: {
      teamId?: string;
      pages?: PageSummary[];
      teamRole?: TeamRole;
      workspaceRole?: string;
    } = {},
  ) {
    const { teamId, pages = [roadmap, notes] } = options;

    client = makeTestQueryClient();
    TestBed.configureTestingModule({
      imports: [Pages],
      providers: [
        provideTestQuery(client),
        provideRouteParams(
          teamId === undefined
            ? { workspaceId: 'w1' }
            : { workspaceId: 'w1', teamId },
        ),
      ],
    });

    const pageQuery = TestBed.inject(PageQuery);
    client.setQueryData(
      teamId === undefined
        ? pageQuery.keys.workspacePages('w1')
        : pageQuery.keys.teamPages('w1', teamId),
      pages,
    );

    client.setQueryData(TestBed.inject(CurrentUserQuery).keys.me, {
      ...makeUser({ id: ME }),
    });
    client.setQueryData(
      TestBed.inject(UserQuery).keys.workspaceMembers('w1'),
      options.workspaceRole ? [{ id: ME, role: options.workspaceRole }] : [],
    );
    if (teamId !== undefined) {
      client.setQueryData(
        TestBed.inject(TeamQuery).keys.teamMembers(teamId),
        options.teamRole ? [{ id: ME, role: options.teamRole }] : [],
      );
      client.setQueryData(TestBed.inject(TeamQuery).keys.team(teamId), {
        id: teamId,
        teamCode: 'VEL',
        name: 'Core',
      });
    }

    fixture = TestBed.createComponent(Pages);
    component = fixture.componentInstance;
    await fixture.whenStable();
  }

  /** The linked title of every rendered row. */
  const titles = () => textsOf(fixture, 'tbody a');

  it('should create', async () => {
    await render();

    expect(component).toBeTruthy();
  });

  it('lists the workspace pages when the route carries no team', async () => {
    await render();

    expect(titles()).toEqual(['Roadmap', 'Meeting notes']);
  });

  it('reads the team list when the route carries a team', async () => {
    await render({ teamId: 't1', pages: [roadmap] });

    expect(titles()).toEqual(['Roadmap']);
  });

  describe('search', () => {
    it('shows everything until something is typed', async () => {
      await render();

      expect(component.filteredPages()).toHaveLength(2);
    });

    it('filters by title, ignoring case', async () => {
      await render();

      await typeInto(fixture, 'input[type="text"]', 'ROAD');

      expect(titles()).toEqual(['Roadmap']);
    });

    it('ignores surrounding whitespace in the search term', async () => {
      await render();
      component.updateSearch('  notes  ');

      expect(component.filteredPages().map((page) => page.id)).toEqual(['p2']);
    });

    it('matches anywhere in the title, not just the start', async () => {
      await render();
      component.updateSearch('map');

      expect(component.filteredPages().map((page) => page.id)).toEqual(['p1']);
    });

    it('falls back to the empty state when nothing matches', async () => {
      await render();

      await typeInto(fixture, 'input[type="text"]', 'nothing here');

      expect(titles()).toEqual([]);
      expect(queryAll(fixture, 'vel-empty-state')).toHaveLength(1);
    });
  });

  describe('routes', () => {
    it('links a workspace page directly under the workspace', async () => {
      await render();

      expect(component.pageRoute('p1')).toEqual([
        '/workspaces',
        'w1',
        'pages',
        'p1',
      ]);
    });

    it('keeps a team page under its team', async () => {
      await render({ teamId: 't1' });

      expect(component.pageRoute('p1')).toEqual([
        '/workspaces',
        'w1',
        'teams',
        't1',
        'pages',
        'p1',
      ]);
    });
  });

  describe('last editor', () => {
    it('credits the author while a page has never been edited', async () => {
      await render();
      const page = makePageSummary({ createdBy: makeUser({ id: 'author' }) });

      expect(component.lastEditor(page).id).toBe('author');
    });

    it('credits the editor once there has been one', async () => {
      await render();
      const page = makePageSummary({
        createdBy: makeUser({ id: 'author' }),
        updatedById: 'editor',
        updatedBy: makeUser({ id: 'editor' }),
      });

      expect(component.lastEditor(page).id).toBe('editor');
    });

    it('renders the editor name in the row', async () => {
      await render({
        pages: [
          makePageSummary({
            id: 'p1',
            title: 'Roadmap',
            createdBy: makeUser({ firstName: 'Grace', lastName: 'Hopper' }),
          }),
        ],
      });

      expect(textsOf(fixture, 'tbody td span').join(' ')).toContain(
        'Grace Hopper',
      );
    });
  });

  describe('delete permission', () => {
    it('lets the author delete their own page', async () => {
      await render();

      expect(component.canDelete(roadmap)).toBe(true);
    });

    it('refuses a plain member a page written by someone else', async () => {
      await render({ teamId: 't1', teamRole: 'member' });

      expect(component.canDelete(notes)).toBe(false);
    });

    it('lets a workspace admin delete any page', async () => {
      await render({ workspaceRole: 'admin' });

      expect(component.canDelete(notes)).toBe(true);
    });

    it('lets a team lead delete a page in their team', async () => {
      await render({ teamId: 't1', teamRole: 'lead' });

      expect(component.canDelete(notes)).toBe(true);
    });

    it('does not extend the lead rule to workspace pages', async () => {
      // `teamRole` can only be read on a team route, so a lead has no say over
      // a workspace-level page they did not write.
      await render({ teamRole: 'lead' });

      expect(component.canDelete(notes)).toBe(false);
    });

    it('only offers the delete control on rows the user may delete', async () => {
      await render();

      expect(queryAll(fixture, 'vel-delete-page-alert-dialog')).toHaveLength(1);
    });
  });

  it('renders the last edit as a relative time', async () => {
    freezeClock('2026-01-02T00:00:00.000Z');
    await render();

    expect(component.formatUpdatedAt('2026-01-01T00:00:00.000Z')).toBe(
      '1 day ago',
    );
  });
});
