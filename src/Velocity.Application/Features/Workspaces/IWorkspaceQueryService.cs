using Velocity.Application.Features.Users;

namespace Velocity.Application.Features.Workspaces;

public interface IWorkspaceQueryService
{
  Task<WorkspaceResponse?> GetByIdAsync(int id, int userId);
  Task<IEnumerable<UserResponse>?> GetMembersAsync(int workspaceId, int userId);
  Task<IEnumerable<MinimalWorkspaceResponse>> GetByUserIdAsync(int userId);
}
