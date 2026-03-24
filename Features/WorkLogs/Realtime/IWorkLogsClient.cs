namespace Velocity.Server.Features.WorkLogs.Realtime
{
  public interface IWorkLogsClient
  {
    Task WorkLogCreated(WorkLogResponse workLog);
    Task WorkLogUpdated(WorkLogResponse workLog);
    Task WorkLogRemoved(WorkLogRemovedResponse workLog);
  }
}
