namespace Velocity.Server.Features.WorkLogs.Realtime
{
  public interface IWorkLogRealtimeNotifier
  {
    Task NotifyWorkLogCreated(WorkLogResponse workLog);
    Task NotifyWorkLogUpdated(WorkLogResponse workLog);
    Task NotifyWorkLogRemoved(WorkLogRemovedResponse workLog);
  }
}
