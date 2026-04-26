using Mapster;
using Microsoft.EntityFrameworkCore;

namespace Velocity.Infrastructure.Features.Projects;

public class ProjectQueryService(DataContext context) : IProjectQueryService
{
  public async Task<MinimalProjectResponse?> GetByIdAsync(int id)
  {
    return await context.Projects
      .Where(p => p.Id == id)
      .ProjectToType<MinimalProjectResponse>()
      .FirstOrDefaultAsync();
  }

  public async Task<IEnumerable<MinimalProjectResponse>> GetByUserIdAsync(int userId)
  {
    return await context.Projects
      .Where(p => p.Workspace != null && p.Workspace.Members.Any(m => m.Id == userId))
      .ProjectToType<MinimalProjectResponse>()
      .ToListAsync();
  }
}
