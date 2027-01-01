import {
  afterRenderEffect,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { debounced } from '@signality/core';
import { BrnCommand } from '@spartan-ng/brain/command';
import { HlmCommandImports } from '@spartan-ng/helm/command';
import { injectQuery } from '@tanstack/angular-query';
import { SearchQuery } from '@core/queries';
import { SearchResult, Team } from '@_shared/types';
import { LoadError } from '@_shared/ui-widgets/load-error/load-error';
import { ITEM_ICONS, itemLink } from '../../item-link';

const GROUPS: { type: SearchResult['type']; label: string }[] = [
  { type: 'issue', label: 'Issues' },
  { type: 'project', label: 'Projects' },
  { type: 'page', label: 'Pages' },
  { type: 'sprint', label: 'Sprints' },
];

@Component({
  selector: 'vel-workspace-search',
  imports: [HlmCommandImports, LoadError, NgIcon],
  templateUrl: './workspace-search.html',
  // Or a long title would widen it past the dialog.
  host: { class: 'block min-w-0' },
})
export class WorkspaceSearch {
  private readonly searchQuery = inject(SearchQuery);
  private readonly router = inject(Router);

  readonly workspaceId = input.required<string>();
  readonly teams = input<Team[]>();
  /** A result was chosen, and is being opened. */
  readonly opened = output<void>();

  private readonly command = viewChild.required(BrnCommand);
  protected readonly icons = ITEM_ICONS;
  // The server has already chosen what matches.
  protected readonly showAll = () => true;

  protected readonly search = signal('');
  protected readonly term = computed(() => this.search().trim());
  private readonly searchedTerm = debounced(this.term, 200);

  protected readonly resultsQuery = injectQuery(() => ({
    ...this.searchQuery.search(this.workspaceId(), this.searchedTerm()),
    enabled: this.searchedTerm() !== '',
  }));
  private readonly results = computed(() =>
    this.term() ? (this.resultsQuery.data() ?? []) : [],
  );
  protected readonly count = computed(() => this.results().length);

  /** Whether what is listed is still what the previous letters found. */
  protected readonly isBehind = computed(
    () =>
      this.term() !== this.searchedTerm() ||
      this.resultsQuery.isPlaceholderData(),
  );

  protected readonly groups = computed(() =>
    GROUPS.map((group) => ({
      ...group,
      results: this.results().filter(({ type }) => type === group.type),
    })).filter(({ results }) => results.length > 0),
  );

  private readonly teamNames = computed(
    () => new Map(this.teams()?.map(({ id, name }) => [id, name])),
  );

  private readonly highlightFirst = afterRenderEffect(() => {
    const first = this.results().length > 0 ? 0 : -1;
    this.command().keyManager.setActiveItem(first);
  });

  protected teamName({ teamId }: SearchResult) {
    return teamId ? this.teamNames().get(teamId) : undefined;
  }

  /** Enter right after typing would open a result of the previous letters. */
  protected onEnter(event: Event) {
    if (this.isBehind()) event.stopPropagation();
  }

  protected openResult(result: SearchResult) {
    this.opened.emit();
    void this.router.navigate([
      '/workspaces',
      this.workspaceId(),
      ...itemLink(result),
    ]);
  }
}
