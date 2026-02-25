using Microsoft.EntityFrameworkCore;
using Velocity.Server.Features.Projects;
using Velocity.Server.Models;

namespace Velocity.Server.Features.Workspaces
{
  public class WorkspaceRepository(DataContext context) : IWorkspaceRepository
  {
    private DataContext _context = context;

    public async Task<WorkspaceResponseDto?> GetWorkspaceById(int id)
    {
      return await _context.Set<Workspace>()
        .Where(w => w.Id == id)
        .Select(w => new WorkspaceResponseDto
        {
          Id = w.Id,
          Name = w.Name,
          Description = w.Description,
          Projects = w.Projects.Select(p => new MinimalProjectResponseDto
          {
            Id = p.Id,
            Name = p.Name,
            Description = p.Description,
            ProjectCode = p.ProjectCode,
            IsPublic = p.IsPublic,
            ProjectLeadId = p.ProjectLeadId
          }).ToList()
        })
        .FirstOrDefaultAsync();
    }

    public async Task<IEnumerable<WorkspaceResponseDto>> GetWorkspaceByUserId(int userId)
    {
      return await _context.Set<Workspace>()
        .Where(w => w.Members.Any(m => m.Id == userId))
        .Select(w => new WorkspaceResponseDto
        {
          Id = w.Id,
          Name = w.Name,
          Description = w.Description,
          Projects = w.Projects.Select(p => new MinimalProjectResponseDto
          {
            Id = p.Id,
            Name = p.Name,
            Description = p.Description,
            ProjectCode = p.ProjectCode,
            IsPublic = p.IsPublic,
            ProjectLeadId = p.ProjectLeadId
          }).ToList()
        })
        .ToListAsync();
    }

    public async Task<Workspace> CreateWorkspace(Workspace workspace)
    {
      _context.Set<Workspace>().Add(workspace);
      await _context.SaveChangesAsync();
      return workspace;
    }
  }
}