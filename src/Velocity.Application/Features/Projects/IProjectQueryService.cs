namespace Velocity.Application.Features.Projects;

public interface IProjectQueryService
{
  Task<MinimalProjectResponse?> GetByIdAsync(int id);
  Task<IEnumerable<MinimalProjectResponse>> GetByUserIdAsync(int userId);
}
