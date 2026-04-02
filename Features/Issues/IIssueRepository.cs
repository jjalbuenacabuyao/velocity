using Velocity.Server.Features.Issues.Realtime;

namespace Velocity.Server.Features.Issues
{
  public interface IIssueRepository
  {
    Task<IssueResponse?> GetIssueByIdAndProjectId(int id, int projectId);
    Task<IEnumerable<MinimalIssueResponse>> GetIssuesByProjectId(int projectId);
    Task<MinimalIssueResponse> CreateIssue(CreateIssueRequest request, int creatorId);
    Task<IssueUpdateResult?> UpdateIssue(int id, UpdateIssueRequest request);
    Task<IssueRemovedResponse?> DeleteIssue(int id, int projectId);
  }
}
