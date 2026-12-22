import {
  Component,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { injectQuery } from '@tanstack/angular-query';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideCircle,
  lucideCircleCheck,
  lucideFlaskConical,
  lucideSearch,
} from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialog, HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { IssueQuery, SprintQuery } from '@core/queries';
import { nextControlId } from '@_shared/utils/control-id';

type Choice = { id: string; key: string | null; title: string };

/** Chooses the team's issue or sprint a test run acts on. */
@Component({
  selector: 'vel-test-run-dialog',
  imports: [
    NgIcon,
    HlmButtonImports,
    HlmDialogImports,
    HlmInputGroupImports,
    HlmSkeletonImports,
  ],
  templateUrl: './test-run-dialog.html',
  styleUrl: './test-run-dialog.css',
  providers: [
    provideIcons({
      lucideCircle,
      lucideCircleCheck,
      lucideFlaskConical,
      lucideSearch,
    }),
  ],
})
export class TestRunDialog {
  private readonly issueQuery = inject(IssueQuery);
  private readonly sprintQuery = inject(SprintQuery);

  readonly workspaceId = input.required<string>();
  readonly teamId = input.required<string>();
  readonly subject = input<'issue' | 'sprint'>('issue');
  readonly running = input(false);
  readonly run = output<string>();

  private readonly dialog = viewChild.required(HlmDialog);

  protected readonly name = nextControlId('test-subject');
  protected readonly search = signal('');
  protected readonly chosen = signal<string | null>(null);

  protected readonly issuesQuery = injectQuery(() => ({
    ...this.issueQuery.searchWorkspaceIssues(
      this.workspaceId(),
      this.search().trim(),
    ),
    enabled: this.subject() === 'issue',
    placeholderData: (previous) => previous,
  }));

  protected readonly sprintsQuery = injectQuery(() => ({
    ...this.sprintQuery.getTeamSprints(this.workspaceId(), this.teamId()),
    enabled: this.subject() === 'sprint',
  }));

  protected readonly pending = computed(() =>
    this.subject() === 'issue'
      ? this.issuesQuery.isPending()
      : this.sprintsQuery.isPending(),
  );

  protected readonly choices = computed<Choice[]>(() => {
    if (this.subject() === 'issue') {
      return (this.issuesQuery.data() ?? [])
        .filter((issue) => issue.teamId === this.teamId())
        .map((issue) => ({
          id: issue.id,
          key: issue.issueKey,
          title: issue.title,
        }));
    }
    const search = this.search().trim().toLowerCase();

    return (this.sprintsQuery.data() ?? [])
      .filter((sprint) => sprint.title.toLowerCase().includes(search))
      .map((sprint) => ({ id: sprint.id, key: null, title: sprint.title }));
  });

  protected readonly noun = computed(() =>
    this.subject() === 'issue' ? 'issue' : 'sprint',
  );

  open() {
    this.chosen.set(null);
    this.dialog().open();
  }

  close() {
    this.dialog().close();
  }

  submit() {
    const issueId = this.chosen();
    if (issueId) this.run.emit(issueId);
  }
}
