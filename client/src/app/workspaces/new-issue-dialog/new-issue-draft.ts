import { inject, linkedSignal, Service } from '@angular/core';
import { Session } from '@core/auth';
import { CreateIssueRequest } from '@_shared/types';

export type NewIssueDefaults = Pick<
  CreateIssueRequest,
  | 'statusId'
  | 'priorityLevelId'
  | 'assigneeId'
  | 'projectId'
  | 'milestoneId'
  | 'sprintId'
  | 'teamId'
  | 'startDate'
>;

export type UnfinishedIssue = {
  workspaceId: string;
  issue: CreateIssueRequest;
  /** What the dialog it was typed in started with. */
  defaults: NewIssueDefaults;
};

/** The issue typed into a dialog that was closed before creating it. */
@Service()
export class NewIssueDraft {
  private readonly session = inject(Session);

  // Another account signing in on this tab must not see it.
  private readonly unfinished = linkedSignal<
    string | null,
    UnfinishedIssue | null
  >({
    source: this.session.userId,
    computation: () => null,
  });

  in(workspaceId: string | undefined): UnfinishedIssue | null {
    const unfinished = this.unfinished();

    return unfinished?.workspaceId === workspaceId ? unfinished : null;
  }

  keep(unfinished: UnfinishedIssue) {
    this.unfinished.set(unfinished);
  }

  clear() {
    this.unfinished.set(null);
  }
}
