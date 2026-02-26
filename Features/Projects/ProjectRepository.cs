using Mapster;
using Microsoft.EntityFrameworkCore;
using Velocity.Server.Models;

namespace Velocity.Server.Features.Projects
{
  public class ProjectRepository(DataContext context) : IProjectRepository
  {

    public async Task<MinimalProjectResponse?> GetProjectById(int id)
    {
      return await context.Projects
        .Where(p => p.Id == id)
        .ProjectToType<MinimalProjectResponse>()
        .FirstOrDefaultAsync();
    }

    public async Task<IEnumerable<MinimalProjectResponse>> GetProjectsByUserId(int userId)
    {
      return await context.Projects
        .Where(p =>
          p.ProjectLeadId == userId ||
          p.Members.Any(m => m.Id == userId)
        )
        .ProjectToType<MinimalProjectResponse>()
        .ToListAsync();
    }

    public async Task<MinimalProjectResponse> CreateProject(CreateProjectRequest project)
    {
      context.Projects.Add(project.Adapt<Project>());
      await context.SaveChangesAsync();
      return project.Adapt<MinimalProjectResponse>();
    }
  }
}