namespace Velocity.Application.Features.Issues
{
  public interface IIssueRepository
  {
    Task<Issue?> GetByIdAsync(int id);
    Task<Issue?> GetByIdAndProjectIdAsync(int id, int projectId);
    Task<Issue> CreateAsync(CreateIssueRequest request, int creatorId);
    Task<Issue?> UpdateAsync(int id, UpdateIssueRequest request);
    Task<bool> DeleteAsync(int id, int projectId);
  }
}
