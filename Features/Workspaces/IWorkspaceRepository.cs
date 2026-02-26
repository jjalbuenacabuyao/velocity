namespace Velocity.Server.Features.Workspaces
{
  public interface IWorkspaceRepository
  {
    Task<WorkspaceResponse?> GetWorkspaceById(int id, int userId);
    Task<IEnumerable<MinimalWorkspaceResponse>> GetWorkspacesByUserId(int userId);
    Task<MinimalWorkspaceResponse> CreateWorkspace(CreateWorkspaceRequest request);
  }
}