namespace Velocity.Application.Features.PriorityLevels;

public interface IPriorityLevelQueryService
{
  Task<PriorityLevelResponse?> GetByIdAsync(int id);
  Task<IEnumerable<PriorityLevelResponse>> GetByWorkspaceIdAsync(int workspaceId);
}
