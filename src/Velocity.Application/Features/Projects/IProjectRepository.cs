namespace Velocity.Application.Features.Projects
{
  public interface IProjectRepository
  {
    Task<Project?> GetByIdAsync(int id);
    Task<Project> CreateAsync(CreateProjectRequest request, int userId);
    Task<bool> IsUserProjectMember(int projectId, int userId);
  }
}
