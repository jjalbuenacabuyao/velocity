namespace Velocity.Application.Features.Issues;

public interface IIssueQueryService
{
  Task<IssueResponse?> GetByIdAndProjectIdAsync(int id, int projectId);
  Task<IEnumerable<MinimalIssueResponse>> GetByProjectIdAsync(int projectId);
  Task<IEnumerable<MinimalIssueResponse>> GetByTeamIdAsync(int teamId);
  Task<MinimalIssueResponse?> GetMinimalByIdAsync(int id);
}
