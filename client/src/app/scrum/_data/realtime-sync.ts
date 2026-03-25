import { effect, inject, Injectable } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { QueryClient } from '@tanstack/angular-query-experimental';
import supabase from '@core/auth/supabase';
import { hubUrl } from '@core/config/app-config';
import { HubConnectionBuilder, LogLevel } from '@microsoft/signalr';
import { map } from 'rxjs';

@Injectable()
export class RealtimeSync {
  private readonly route = inject(ActivatedRoute);
  private readonly queryClient = inject(QueryClient);

  private readonly routeWithWorkspaceId = this.route.parent ?? this.route;
  private readonly workspaceId = toSignal(
    this.routeWithWorkspaceId.paramMap.pipe(map((params) => Number(params.get('workspaceId')))),
    {
      initialValue: Number(this.routeWithWorkspaceId.snapshot.paramMap.get('workspaceId')),
    },
  );

  private readonly syncWorkLogsRealtime = effect((onCleanup) => {
    const workspaceId = this.workspaceId();
    if (!Number.isFinite(workspaceId) || workspaceId <= 0) return;

    const connection = new HubConnectionBuilder()
      .withUrl(hubUrl('/hubs/worklogs'), {
        accessTokenFactory: async () => {
          const { data } = await supabase.auth.getSession();
          return data.session?.access_token ?? '';
        },
      })
      .withAutomaticReconnect()
      .configureLogging(LogLevel.Warning)
      .build();

    const invalidateWorkspaceWorkLogs = () =>
      this.queryClient.invalidateQueries({ queryKey: ['workspace-worklogs', workspaceId] });

    connection.on('WorkLogCreated', invalidateWorkspaceWorkLogs);
    connection.on('WorkLogUpdated', invalidateWorkspaceWorkLogs);
    connection.on('WorkLogRemoved', invalidateWorkspaceWorkLogs);
    connection.onreconnected(() => connection.invoke('SubscribeToWorkspace', workspaceId));

    void connection
      .start()
      .then(() => connection.invoke('SubscribeToWorkspace', workspaceId))
      .catch((error: unknown) => {
        console.error('Failed to connect to the worklogs hub.', error);
      });

    onCleanup(() => {
      void connection
        .invoke('UnsubscribeFromWorkspace', workspaceId)
        .catch(() => undefined)
        .finally(() => {
          void connection.stop();
        });
    });
  });
}
