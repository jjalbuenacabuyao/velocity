import { Component, inject } from '@angular/core';
import { injectQuery } from '@tanstack/angular-query';
import { CurrentUserQuery } from '@core/queries';
import { MY_ISSUES_FILTER_FIELDS } from '@_shared/types';
import { IssueListScope } from '@_shared/ui-widgets/issue-group-feed/issue-group-feed';
import { IssuesPage } from '../team-issues/issues-page/issues-page';
import { injectPageTitle } from '@core/navigation/page-title';

@Component({
  selector: 'vel-my-issues',
  imports: [IssuesPage],
  templateUrl: './my-issues.html',
  styleUrl: './my-issues.css',
  host: { class: 'flex h-full flex-col' },
})
export class MyIssues {
  private readonly meQuery = inject(CurrentUserQuery);

  private readonly meQueryResult = injectQuery(() => ({
    ...this.meQuery.getMe(),
  }));
  protected readonly me = this.meQueryResult.data;

  private readonly syncPageTitle = injectPageTitle(() => 'My Issues');

  protected readonly filterFields = MY_ISSUES_FILTER_FIELDS;
  protected readonly feedScope: IssueListScope = { kind: 'me' };
}
