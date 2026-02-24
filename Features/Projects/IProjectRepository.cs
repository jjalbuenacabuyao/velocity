using Velocity.Server.Models;

namespace Velocity.Server.Features.Projects
{
  public interface IProjectRepository
  {
    Task<Project?> GetProjectById(int id);
    Task<IEnumerable<Project>> GetProjectsByUserId(int userId);
    Task<Project> CreateProject(Project project);
  }
}