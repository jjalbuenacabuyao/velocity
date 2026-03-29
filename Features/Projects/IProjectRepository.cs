using Velocity.Server.Features.Users.DTOs;
using Velocity.Server.Models;

namespace Velocity.Server.Features.Projects
{
  public interface IProjectRepository
  {
    Task<MinimalProjectResponse?> GetProjectById(int id);
    Task<IEnumerable<MinimalProjectResponse>> GetProjectsByUserId(int userId);
    Task<IEnumerable<UserResponse>> GetProjectMembers(int projectId);
    Task<MinimalProjectResponse> CreateProject(CreateProjectRequest request, int userId);
    Task<MinimalProjectResponse?> UpdateProjectDefaults(int projectId, UpdateProjectDefaultsRequest request);
    Task<bool> IsUserProjectMember(int projectId, int userId);
  }
}
