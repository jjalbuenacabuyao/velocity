namespace Velocity.Application.Features.Sprints;

public interface ISprintQueryService
{
  Task<IEnumerable<SprintResponse>> GetByWorkspaceIdAsync(int workspaceId);
  Task<SprintResponse?> GetByIdAndWorkspaceIdAsync(int id, int workspaceId);
}
