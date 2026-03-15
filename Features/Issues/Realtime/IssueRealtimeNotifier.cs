using Microsoft.AspNetCore.SignalR;

namespace Velocity.Server.Features.Issues.Realtime
{
  public class IssueRealtimeNotifier(IHubContext<IssuesHub, IIssuesClient> hubContext) : IIssueRealtimeNotifier
  {
    public Task NotifyIssueCreated(MinimalIssueResponse issue)
    {
      return hubContext.Clients
        .Group(IssuesHub.GetProjectGroupName(issue.ProjectId))
        .IssueCreated(issue);
    }

    public async Task NotifyIssueUpdated(IssueUpdateResult updatedIssue)
    {
      await hubContext.Clients
        .Group(IssuesHub.GetProjectGroupName(updatedIssue.Issue.ProjectId))
        .IssueUpdated(updatedIssue.Issue);

      if (updatedIssue.PreviousProjectId == updatedIssue.Issue.ProjectId)
        return;

      await hubContext.Clients
        .Group(IssuesHub.GetProjectGroupName(updatedIssue.PreviousProjectId))
        .IssueRemoved(new IssueRemovedResponse
        {
          IssueId = updatedIssue.Issue.Id,
          ProjectId = updatedIssue.PreviousProjectId
        });
    }

    public Task NotifyIssueRemoved(IssueRemovedResponse removedIssue)
    {
      return hubContext.Clients
        .Group(IssuesHub.GetProjectGroupName(removedIssue.ProjectId))
        .IssueRemoved(removedIssue);
    }
  }
}
