namespace Velocity.Server.Features.Issues.Realtime
{
  public interface IIssuesClient
  {
    Task IssueCreated(MinimalIssueResponse issue);
    Task IssueUpdated(MinimalIssueResponse issue);
    Task IssueRemoved(IssueRemovedResponse issue);
  }
}
