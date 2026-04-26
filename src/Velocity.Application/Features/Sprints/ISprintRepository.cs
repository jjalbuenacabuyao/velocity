namespace Velocity.Application.Features.Sprints
{
  public interface ISprintRepository
  {
    Task<Sprint?> GetByIdAndWorkspaceIdAsync(int id, int workspaceId);
    Task<Sprint> CreateAsync(CreateSprintRequest request, int creatorId);
    Task<Sprint?> UpdateAsync(int id, int workspaceId, UpdateSprintRequest request);
    Task<bool> DeleteAsync(int id, int workspaceId);
  }
}
