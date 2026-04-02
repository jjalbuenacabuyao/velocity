using Velocity.Server.Features.Users.DTOs;

namespace Velocity.Server.Features.Workspaces
{
  public interface IWorkspaceRepository
  {
    Task<WorkspaceResponse?> GetWorkspaceById(int id, int userId);
    Task<IEnumerable<UserResponse>?> GetWorkspaceMembers(int workspaceId, int userId);
    Task<IEnumerable<MinimalWorkspaceResponse>> GetWorkspacesByUserId(int userId);
    Task<MinimalWorkspaceResponse> CreateWorkspace(CreateWorkspaceRequest request, int creatorId);
    Task<UserResponse?> AddWorkspaceMember(int workspaceId, int requesterId, int memberId);
  }
}
