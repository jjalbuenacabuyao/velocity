namespace Velocity.Server.Features.Sprints
{
  public interface ISprintRepository
  {
    Task<IEnumerable<SprintResponse>> GetSprintsByWorkspaceId(int workspaceId);
    Task<SprintResponse?> GetSprintByIdAndWorkspaceId(int id, int workspaceId);
    Task<SprintResponse> CreateSprint(CreateSprintRequest request, int creatorId);
    Task<SprintResponse?> UpdateSprint(int id, int workspaceId, UpdateSprintRequest request);
    Task<bool> DeleteSprint(int id, int workspaceId);
  }
}
