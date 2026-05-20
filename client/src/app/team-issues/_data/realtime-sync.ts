import { effect, inject, Injectable } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { IssueQueries } from '@core/queries';
import { MinimalIssue } from '@core/types';
import supabase from '@core/auth/supabase';
import { hubUrl } from '@core/config/app-config';
import { HubConnectionBuilder, LogLevel } from '@microsoft/signalr';

type IssueRemovedEvent = {
  issueId: number;
  teamId: number;
};

@Injectable({
  providedIn: 'root',
})
export class RealtimeSync {
  private readonly route = inject(ActivatedRoute);
  private readonly queryClient = inject(QueryClient);
  private readonly issueQueries = inject(IssueQueries);

  private readonly teamId = Number(this.route.snapshot.paramMap.get('teamId'));
  private readonly issuesQueryKey = this.issueQueries.keys.byTeamId(this.teamId);

  private readonly syncIssuesRealtime = effect((onCleanup) => {
    if (!Number.isFinite(this.teamId)) return;

    const connection = new HubConnectionBuilder()
      .withUrl(hubUrl('/hubs/issues'), {
        accessTokenFactory: async () => {
          const { data } = await supabase.auth.getSession();
          return data.session?.access_token ?? '';
        },
      })
      .withAutomaticReconnect()
      .configureLogging(LogLevel.Warning)
      .build();

    connection.on('IssueCreated', (issue: MinimalIssue) => {
      this.upsertIssue(this.issuesQueryKey, issue);
    });
    connection.on('IssueUpdated', (issue: MinimalIssue) => {
      this.upsertIssue(this.issuesQueryKey, issue);
    });
    connection.on('IssueRemoved', (issue: IssueRemovedEvent) => {
      if (issue.teamId !== this.teamId) return;
      this.removeIssue(this.issuesQueryKey, issue.issueId);
    });
    connection.onreconnected(() => connection.invoke('SubscribeToTeam', this.teamId));

    void connection
      .start()
      .then(() => connection.invoke('SubscribeToTeam', this.teamId))
      .catch((error: unknown) => {
        console.error('Failed to connect to the issues hub.', error);
      });

    onCleanup(() => {
      void connection
        .invoke('UnsubscribeFromTeam', this.teamId)
        .catch(() => undefined)
        .finally(() => {
          void connection.stop();
        });
    });
  });

  private upsertIssue(queryKey: readonly unknown[], issue: MinimalIssue) {
    this.queryClient.setQueryData<MinimalIssue[]>(queryKey, (currentIssues = []) => {
      const existingIndex = currentIssues.findIndex((currentIssue) => currentIssue.id === issue.id);

      if (existingIndex === -1) {
        return [...currentIssues, issue];
      }

      const nextIssues = [...currentIssues];
      nextIssues[existingIndex] = issue;
      return nextIssues;
    });
  }

  private removeIssue(queryKey: readonly unknown[], issueId: number) {
    this.queryClient.setQueryData<MinimalIssue[]>(queryKey, (currentIssues = []) =>
      currentIssues.filter((issue) => issue.id !== issueId),
    );
  }
}
