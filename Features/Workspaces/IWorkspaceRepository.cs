using Velocity.Server.Models;

namespace Velocity.Server.Features.Workspaces
{
  public interface IWorkspaceRepository
  {
    Task<Workspace?> GetWorkspaceById(int id);
    Task<IEnumerable<Workspace>> GetWorkspaceByUserId(int userId);
    Task<Workspace> CreateWorkspace(Workspace workspace);
  }
}