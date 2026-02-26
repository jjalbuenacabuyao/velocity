using Velocity.Server.Models;

namespace Velocity.Server.Features.Projects
{
  public interface IProjectRepository
  {
    Task<MinimalProjectResponse?> GetProjectById(int id);
    Task<IEnumerable<MinimalProjectResponse>> GetProjectsByUserId(int userId);
    Task<MinimalProjectResponse> CreateProject(CreateProjectRequest project);
  }
}