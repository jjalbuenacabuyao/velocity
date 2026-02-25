using Velocity.Server.Models;

namespace Velocity.Server.Features.Workspaces
{
  public interface IWorkspaceRepository
  {
    Task<WorkspaceResponseDto?> GetWorkspaceById(int id);
    Task<IEnumerable<WorkspaceResponseDto>> GetWorkspaceByUserId(int userId);
    Task<Workspace> CreateWorkspace(Workspace workspace);
  }
}