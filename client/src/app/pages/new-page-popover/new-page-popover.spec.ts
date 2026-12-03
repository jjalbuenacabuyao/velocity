import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { PageRepo } from '@core/api/page-repo';
import { PageQuery } from '@core/queries';
import { PageSummary } from '@_shared/types';
import { makePage } from '@testing/fixtures';
import {
  flushAsync,
  makeTestQueryClient,
  provideTestQuery,
} from '@testing/query';
import { provideRouteParams } from '@testing/route';
import { NewPagePopover } from './new-page-popover';

describe('NewPagePopover', () => {
  const repo = { createWorkspacePage: vi.fn(), createTeamPage: vi.fn() };

  let fixture: ComponentFixture<NewPagePopover>;
  let component: NewPagePopover;
  let client: QueryClient;
  let navigate: ReturnType<typeof vi.spyOn>;

  async function render(teamId?: string) {
    client = makeTestQueryClient();
    TestBed.configureTestingModule({
      imports: [NewPagePopover],
      providers: [
        provideTestQuery(client),
        { provide: PageRepo, useValue: repo },
        provideRouteParams(
          teamId === undefined
            ? { workspaceId: 'w1' }
            : { workspaceId: 'w1', teamId },
        ),
      ],
    });

    fixture = TestBed.createComponent(NewPagePopover);
    component = fixture.componentInstance;
    navigate = vi
      .spyOn(TestBed.inject(Router), 'navigate')
      .mockResolvedValue(true);
    await fixture.whenStable();
  }

  /** Fills the form and submits it the way the template does. */
  async function submit(title: string) {
    component.pageModel.set({ title });
    await fixture.whenStable();

    component.submit(new SubmitEvent('submit'));
    await flushAsync();
    await fixture.whenStable();
  }

  beforeEach(() => {
    repo.createWorkspacePage.mockResolvedValue(makePage({ id: 'p9' }));
    repo.createTeamPage.mockResolvedValue(makePage({ id: 'p9', teamId: 't1' }));
  });

  it('should create', async () => {
    await render();

    expect(component).toBeTruthy();
  });

  describe('validation', () => {
    it('refuses an empty title', async () => {
      await render();

      await submit('');

      expect(repo.createWorkspacePage).not.toHaveBeenCalled();
    });

    it('refuses a title that is only whitespace', async () => {
      await render();

      await submit('   ');

      expect(repo.createWorkspacePage).not.toHaveBeenCalled();
    });
  });

  describe('creating', () => {
    it('creates a workspace page when the route carries no team', async () => {
      await render();

      await submit('Roadmap');

      expect(repo.createWorkspacePage).toHaveBeenCalledWith('w1', {
        title: 'Roadmap',
      });
    });

    it('creates a team page when the route carries a team', async () => {
      await render('t1');

      await submit('Retro notes');

      expect(repo.createTeamPage).toHaveBeenCalledWith('w1', 't1', {
        title: 'Retro notes',
      });
      expect(repo.createWorkspacePage).not.toHaveBeenCalled();
    });

    it('trims the title before sending it', async () => {
      await render();

      await submit('  Roadmap  ');

      expect(repo.createWorkspacePage).toHaveBeenCalledWith('w1', {
        title: 'Roadmap',
      });
    });
  });

  describe('after a successful create', () => {
    it('opens the new page straight away', async () => {
      await render();

      await submit('Roadmap');

      expect(navigate).toHaveBeenCalledWith([
        '/workspaces',
        'w1',
        'pages',
        'p9',
      ]);
    });

    it('opens a team page under its team', async () => {
      await render('t1');

      await submit('Retro notes');

      expect(navigate).toHaveBeenCalledWith([
        '/workspaces',
        'w1',
        'teams',
        't1',
        'pages',
        'p9',
      ]);
    });

    it('closes the popover', async () => {
      await render();

      await submit('Roadmap');

      expect(component.popoverState()).toBe('closed');
    });

    it('empties the form so the next page starts blank', async () => {
      await render();

      await submit('Roadmap');

      expect(component.pageModel().title).toBe('');
    });

    it('puts the new page at the top of the list', async () => {
      await render();
      const key = TestBed.inject(PageQuery).keys.workspacePages('w1');
      client.setQueryData(key, []);

      await submit('Roadmap');

      expect(client.getQueryData<PageSummary[]>(key)).toHaveLength(1);
    });
  });

  it('keeps the popover open when the create fails', async () => {
    repo.createWorkspacePage.mockRejectedValue(new Error('nope'));
    await render();

    await submit('Roadmap');

    expect(component.popoverState()).not.toBe('closed');
    expect(navigate).not.toHaveBeenCalled();
  });
});
