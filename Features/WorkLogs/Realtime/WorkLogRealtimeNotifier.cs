using Microsoft.AspNetCore.SignalR;
using Velocity.Server.Features.Workspaces;

namespace Velocity.Server.Features.WorkLogs.Realtime
{
  public class WorkLogRealtimeNotifier(
    IHubContext<WorkLogsHub, IWorkLogsClient> hubContext,
    IWorkspaceRepository workspaceRepository
  ) : IWorkLogRealtimeNotifier
  {
    public async Task NotifyWorkLogCreated(WorkLogResponse workLog)
    {
      foreach (var workspaceId in await GetWorkspaceIds(workLog.UserId))
      {
        await hubContext.Clients
          .Group(WorkLogsHub.GetWorkspaceGroupName(workspaceId))
          .WorkLogCreated(workLog);
      }
    }

    public async Task NotifyWorkLogUpdated(WorkLogResponse workLog)
    {
      foreach (var workspaceId in await GetWorkspaceIds(workLog.UserId))
      {
        await hubContext.Clients
          .Group(WorkLogsHub.GetWorkspaceGroupName(workspaceId))
          .WorkLogUpdated(workLog);
      }
    }

    public async Task NotifyWorkLogRemoved(WorkLogRemovedResponse workLog)
    {
      foreach (var workspaceId in await GetWorkspaceIds(workLog.UserId))
      {
        await hubContext.Clients
          .Group(WorkLogsHub.GetWorkspaceGroupName(workspaceId))
          .WorkLogRemoved(workLog);
      }
    }

    private async Task<IEnumerable<int>> GetWorkspaceIds(int userId)
    {
      return (await workspaceRepository.GetWorkspacesByUserId(userId))
        .Select(workspace => workspace.Id);
    }
  }
}
