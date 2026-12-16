import { ComponentFixture, TestBed } from '@angular/core/testing';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { PageRepo } from '@core/api/page-repo';
import { PageQuery } from '@core/queries';
import { PageSummary } from '@_shared/types';
import { makePageSummary } from '@testing/fixtures';
import {
  flushAsync,
  makeTestQueryClient,
  provideTestQuery,
} from '@testing/query';
import { provideRouteParams } from '@testing/route';
import { DeletePageAlertDialog } from './delete-page-alert-dialog';

describe('DeletePageAlertDialog', () => {
  const repo = { deletePage: vi.fn() };

  let fixture: ComponentFixture<DeletePageAlertDialog>;
  let component: DeletePageAlertDialog;
  let client: QueryClient;

  async function render(teamId?: string) {
    client = makeTestQueryClient();
    TestBed.configureTestingModule({
      imports: [DeletePageAlertDialog],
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

    const key =
      teamId === undefined
        ? TestBed.inject(PageQuery).keys.workspacePages('w1')
        : TestBed.inject(PageQuery).keys.teamPages('w1', teamId);
    client.setQueryData(key, [
      makePageSummary({ id: 'p1', teamId: teamId ?? null }),
      makePageSummary({ id: 'p2', teamId: teamId ?? null }),
    ]);

    fixture = TestBed.createComponent(DeletePageAlertDialog);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('pageId', 'p1');
    await fixture.whenStable();

    return key;
  }

  /** Runs the mutation the confirm button fires. */
  async function confirmDelete() {
    component.pageMutation.mutate();
    await flushAsync();
    await fixture.whenStable();
  }

  beforeEach(() => {
    repo.deletePage.mockResolvedValue(null);
  });

  it('should create', async () => {
    await render();

    expect(component).toBeTruthy();
  });

  it('deletes the page named by the input', async () => {
    await render();

    await confirmDelete();

    expect(repo.deletePage).toHaveBeenCalledWith('w1', 'p1');
  });

  it('deletes through the workspace route even for a team page', async () => {
    await render('t1');

    await confirmDelete();

    expect(repo.deletePage).toHaveBeenCalledWith('w1', 'p1');
  });

  it('drops the row from the list it belongs to', async () => {
    const key = await render('t1');

    await confirmDelete();

    expect(client.getQueryData<PageSummary[]>(key)!.map((p) => p.id)).toEqual([
      'p2',
    ]);
  });

  it('restores the row when the delete fails', async () => {
    repo.deletePage.mockRejectedValue(new Error('nope'));
    const key = await render();

    await confirmDelete();

    expect(client.getQueryData<PageSummary[]>(key)!.map((p) => p.id)).toEqual([
      'p1',
      'p2',
    ]);
  });
});
