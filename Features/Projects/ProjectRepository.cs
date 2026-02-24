using Microsoft.EntityFrameworkCore;
using Velocity.Server.Models;

namespace Velocity.Server.Features.Projects
{
  public class ProjectRepository(DataContext context) : IProjectRepository
  {
    private DataContext _context = context;

    public async Task<Project?> GetProjectById(int id)
    {
      return await _context.Set<Project>().FindAsync(id);
    }

    public async Task<IEnumerable<Project>> GetProjectsByUserId(int userId)
    {
      return await _context.Set<Project>()
        .Where(p =>
          p.ProjectLeadId == userId ||
          p.Members.Any(m => m.Id == userId)
        )
        .ToListAsync();
    }

    public async Task<Project> CreateProject(Project project)
    {
      _context.Set<Project>().Add(project);
      await _context.SaveChangesAsync();
      return project;
    }
  }
}