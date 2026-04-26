namespace Velocity.Application.Features.Issues.Realtime
{
  public interface IIssueRealtimeNotifier
  {
    Task NotifyIssueCreated(MinimalIssueResponse issue);
    Task NotifyIssueUpdated(IssueUpdateResult updatedIssue);
    Task NotifyIssueRemoved(IssueRemovedResponse removedIssue);
  }
}
