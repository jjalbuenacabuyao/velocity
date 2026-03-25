import { effect, inject, Injectable } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { MinimalIssue } from '@core/types';
import supabase from '@core/auth/supabase';
import { hubUrl } from '@core/config/app-config';
import { HubConnectionBuilder, LogLevel } from '@microsoft/signalr';
import { QueryKeys } from '../_store/query-keys';

type IssueRemovedEvent = {
  issueId: number;
  projectId: number;
};

@Injectable({
  providedIn: 'root',
})
export class RealtimeSync {
  private readonly route = inject(ActivatedRoute);
  private readonly queryClient = inject(QueryClient);
  private readonly queryKeys = inject(QueryKeys);

  private readonly projectId = Number(this.route.snapshot.paramMap.get('projectId'));

  private readonly syncIssuesRealtime = effect((onCleanup) => {
    const issuesQueryKey = this.queryKeys.issuesQueryKey();
    if (!Number.isFinite(this.projectId) || !issuesQueryKey.length) return;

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
      this.upsertIssue(issuesQueryKey, issue);
    });
    connection.on('IssueUpdated', (issue: MinimalIssue) => {
      this.upsertIssue(issuesQueryKey, issue);
    });
    connection.on('IssueRemoved', (issue: IssueRemovedEvent) => {
      if (issue.projectId !== this.projectId) return;
      this.removeIssue(issuesQueryKey, issue.issueId);
    });
    connection.onreconnected(() => connection.invoke('SubscribeToProject', this.projectId));

    void connection
      .start()
      .then(() => connection.invoke('SubscribeToProject', this.projectId))
      .catch((error: unknown) => {
        console.error('Failed to connect to the issues hub.', error);
      });

    onCleanup(() => {
      void connection
        .invoke('UnsubscribeFromProject', this.projectId)
        .catch(() => undefined)
        .finally(() => {
          void connection.stop();
        });
    });
  });

  private upsertIssue(queryKey: (string | number)[], issue: MinimalIssue) {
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

  private removeIssue(queryKey: (string | number)[], issueId: number) {
    this.queryClient.setQueryData<MinimalIssue[]>(queryKey, (currentIssues = []) =>
      currentIssues.filter((issue) => issue.id !== issueId),
    );
  }
}
