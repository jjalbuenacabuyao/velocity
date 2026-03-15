namespace Velocity.Server.Features.Issues.Realtime
{
  public class IssueUpdateResult
  {
    public required MinimalIssueResponse Issue { get; init; }
    public required int PreviousProjectId { get; init; }
  }
}
