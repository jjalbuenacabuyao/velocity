namespace Velocity.Server.Features.Issues
{
  public interface IIssueRepository
  {
    Task<IssueResponse?> GetIssueByIdAndProjectId(int id, int projectId);
    Task<IEnumerable<MinimalIssueResponse>> GetIssuesByProjectId(int projectId);
    Task<MinimalIssueResponse> CreateIssue(CreateIssueRequest request);
    Task<MinimalIssueResponse?> UpdateIssue(int id, UpdateIssueRequest request);
  }
}