using Microsoft.EntityFrameworkCore;
using System.Linq.Expressions;

namespace Velocity.Infrastructure.Features.Sprints;

public class SprintQueryService(DataContext context) : ISprintQueryService
{
  private static readonly Expression<Func<Sprint, SprintResponse>> SprintResponseProjection = sprint => new()
  {
    Id = sprint.Id,
    Title = sprint.Title,
    Description = sprint.Description,
    StartDate = sprint.StartDate,
    EndDate = sprint.EndDate,
    Status = sprint.Status,
    IssuesCount = sprint.Issues.Count,
    WorkspaceId = sprint.WorkspaceId
  };

  public async Task<IEnumerable<SprintResponse>> GetByWorkspaceIdAsync(int workspaceId)
  {
    return await context.Sprints
      .Where(s => s.WorkspaceId == workspaceId)
      .OrderBy(s => s.StartDate)
      .Select(SprintResponseProjection)
      .ToListAsync();
  }

  public async Task<SprintResponse?> GetByIdAndWorkspaceIdAsync(int id, int workspaceId)
  {
    return await context.Sprints
      .Where(s => s.Id == id && s.WorkspaceId == workspaceId)
      .Select(SprintResponseProjection)
      .FirstOrDefaultAsync();
  }
}
