namespace Velocity.Server.Features.Projects
{
  public interface IProjectRepository
  {
    Task<MinimalProjectResponse?> GetProjectById(int id);
    Task<IEnumerable<MinimalProjectResponse>> GetProjectsByUserId(int userId);
    Task<MinimalProjectResponse> CreateProject(CreateProjectRequest request, int userId);
    Task<MinimalProjectResponse?> UpdateProjectDefaults(int projectId, UpdateProjectDefaultsRequest request);
    Task<bool> IsUserProjectMember(int projectId, int userId);
  }
}
