import { ComponentFixture, TestBed } from '@angular/core/testing';
import { QueryClient } from '@tanstack/angular-query';
import { PageRepo } from '@core/api/page-repo';
import { CurrentUserQuery, PageQuery } from '@core/queries';
import { Page } from '@_shared/types';
import { query } from '@testing/dom';
import { makePage, makeUser } from '@testing/fixtures';
import {
  flushAsync,
  makeTestQueryClient,
  provideTestQuery,
} from '@testing/query';
import { PageDetail } from './page';

describe('PageDetail', () => {
  const repo = {
    getPageById: vi.fn(),
    updatePage: vi.fn(),
  };

  let fixture: ComponentFixture<PageDetail>;
  let component: PageDetail;
  let client: QueryClient;

  const stored = (over: Partial<Page> = {}) =>
    makePage({
      id: 'p1',
      title: 'Roadmap',
      content: '<p>Old</p>',
      ...over,
    });

  async function render(options: { page?: Page } = {}) {
    const { page = stored() } = options;

    client = makeTestQueryClient();
    TestBed.configureTestingModule({
      imports: [PageDetail],
      providers: [
        provideTestQuery(client),
        { provide: PageRepo, useValue: repo },
      ],
    });

    client.setQueryData(TestBed.inject(PageQuery).keys.page('w1', 'p1'), page);
    client.setQueryData(TestBed.inject(CurrentUserQuery).keys.me, makeUser());

    fixture = TestBed.createComponent(PageDetail);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('workspaceId', 'w1');
    fixture.componentRef.setInput('pageId', 'p1');
    await fixture.whenStable();
  }

  const titleInput = () => query<HTMLTextAreaElement>(fixture, 'textarea')!;

  it('should create', async () => {
    await render();

    expect(component).toBeTruthy();
  });

  it('renders the stored title and body', async () => {
    await render();

    expect(titleInput().value).toBe('Roadmap');
    expect((fixture.nativeElement as HTMLElement).innerHTML).toContain('Old');
  });

  describe('saving the title', () => {
    // A block body, not an expression: an arrow returning the mock hands
    // Vitest the mock itself as a cleanup hook, which then "calls" it after
    // every test and pollutes the next one's call history.
    beforeEach(() => {
      repo.updatePage.mockResolvedValue(stored());
    });

    it('sends the trimmed title', async () => {
      await render();

      component.saveTitle('  Renamed  ');
      await flushAsync();

      expect(repo.updatePage).toHaveBeenCalledWith('w1', 'p1', {
        title: 'Renamed',
      });
    });

    it('ignores a title that has not changed', async () => {
      await render();

      component.saveTitle('Roadmap');
      await flushAsync();

      expect(repo.updatePage).not.toHaveBeenCalled();
    });

    it('ignores an emptied title rather than clearing the page name', async () => {
      await render();

      component.saveTitle('   ');
      await flushAsync();

      expect(repo.updatePage).not.toHaveBeenCalled();
    });
  });

  describe('saving the body', () => {
    beforeEach(() => {
      repo.updatePage.mockResolvedValue(stored());
    });

    it('sends the new body as-is, whitespace included', async () => {
      await render();

      component.saveContent('<p>New </p>');
      await flushAsync();

      expect(repo.updatePage).toHaveBeenCalledWith('w1', 'p1', {
        content: '<p>New </p>',
      });
    });

    it('ignores a body identical to what is stored', async () => {
      await render();

      component.saveContent('<p>Old</p>');
      await flushAsync();

      expect(repo.updatePage).not.toHaveBeenCalled();
    });

    it('reports the save once it lands', async () => {
      await render();

      component.saveContent('<p>New</p>');
      await flushAsync();
      await fixture.whenStable();

      expect(component['saveStatus']()).toBe('saved');
    });

    it('does not report a save that failed', async () => {
      repo.updatePage.mockRejectedValue(new Error('nope'));
      await render();

      component.saveContent('<p>New</p>');
      await flushAsync();
      await fixture.whenStable();

      expect(component['saveStatus']()).toBe('retrying');
    });
  });

  describe('the title input keyboard', () => {
    it('commits on Enter by blurring the field', async () => {
      await render();
      const input = titleInput();
      const blur = vi.spyOn(input, 'blur');

      component.onTitleKeydown(
        new KeyboardEvent('keydown', { key: 'Enter' }),
        input,
      );

      expect(blur).toHaveBeenCalled();
      expect(input.value).toBe('Roadmap');
    });

    it('commits on Escape too, keeping what was typed', async () => {
      await render();
      const input = titleInput();
      const blur = vi.spyOn(input, 'blur');
      input.value = 'Half-typed';

      component.onTitleKeydown(
        new KeyboardEvent('keydown', { key: 'Escape' }),
        input,
      );

      expect(blur).toHaveBeenCalled();
      expect(input.value).toBe('Half-typed');
    });

    it('leaves other keys alone', async () => {
      await render();
      const input = titleInput();
      const blur = vi.spyOn(input, 'blur');

      component.onTitleKeydown(
        new KeyboardEvent('keydown', { key: 'a' }),
        input,
      );

      expect(blur).not.toHaveBeenCalled();
    });
  });

  describe('attribution', () => {
    it('credits the author until the page is edited', async () => {
      await render({ page: stored({ createdBy: makeUser({ id: 'author' }) }) });

      expect(component.lastEditor()?.id).toBe('author');
    });

    it('credits the last editor once there has been one', async () => {
      await render({
        page: stored({
          createdBy: makeUser({ id: 'author' }),
          updatedById: 'editor',
          updatedBy: makeUser({ id: 'editor' }),
        }),
      });

      expect(component.lastEditor()?.id).toBe('editor');
    });
  });
});
