using Mapster;
using Microsoft.EntityFrameworkCore;

namespace Velocity.Infrastructure.Features.Workspaces;

public class WorkspaceQueryService(DataContext context) : IWorkspaceQueryService
{
  public async Task<WorkspaceResponse?> GetByIdAsync(int id, int userId)
  {
    return await context.Workspaces
      .Where(w => w.Id == id && w.Members.Any(member => member.Id == userId))
      .Select(w => new WorkspaceResponse
      {
        Id = w.Id,
        Name = w.Name,
        Description = w.Description,
        Projects = w.Projects
          .Select(p => new MinimalProjectResponse
          {
            Id = p.Id,
            Name = p.Name,
            Description = p.Description,
            ProjectCode = p.ProjectCode,
            IsPublic = p.IsPublic,
            ProjectLeadId = p.ProjectLeadId,
            DefaultStatusId = p.DefaultStatusId,
            DefaultPriorityLevelId = p.DefaultPriorityLevelId
          })
          .ToList()
      })
      .FirstOrDefaultAsync();
  }

  public async Task<IEnumerable<UserResponse>?> GetMembersAsync(int workspaceId, int userId)
  {
    var isWorkspaceMember = await context.Workspaces
      .AnyAsync(w => w.Id == workspaceId && w.Members.Any(m => m.Id == userId));

    if (!isWorkspaceMember)
      return null;

    return await context.Workspaces
      .Where(w => w.Id == workspaceId)
      .SelectMany(w => w.Members)
      .ProjectToType<UserResponse>()
      .ToListAsync();
  }

  public async Task<IEnumerable<MinimalWorkspaceResponse>> GetByUserIdAsync(int userId)
  {
    return await context.Workspaces
      .Where(w => w.Members.Any(m => m.Id == userId))
      .ProjectToType<MinimalWorkspaceResponse>()
      .ToListAsync();
  }
}
