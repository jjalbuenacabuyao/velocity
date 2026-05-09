namespace Velocity.Application.Features.Workspaces
{
  public interface IWorkspaceRepository
  {
    Task<Workspace?> GetByIdAsync(int id, int userId);
    Task<Workspace> CreateAsync(CreateWorkspaceRequest request, int creatorId);
    Task<Workspace?> UpdateDefaultsAsync(int workspaceId, UpdateWorkspaceDefaultsRequest request);
    Task<User?> AddMemberAsync(int workspaceId, int requesterId, int memberId);
    Task<bool> IsUserWorkspaceMemberAsync(int workspaceId, int userId);
    Task<IEnumerable<int>> GetWorkspaceIdsByUserIdAsync(int userId);
  }
}
