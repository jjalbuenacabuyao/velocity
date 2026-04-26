using Mapster;
using Microsoft.EntityFrameworkCore;

namespace Velocity.Infrastructure.Features.Sprints;

public class SprintRepository(DataContext context) : ISprintRepository
{
  public Task<Sprint?> GetByIdAndWorkspaceIdAsync(int id, int workspaceId)
  {
    return context.Sprints
      .FirstOrDefaultAsync(s => s.Id == id && s.WorkspaceId == workspaceId);
  }

  public async Task<Sprint> CreateAsync(CreateSprintRequest request, int creatorId)
  {
    var sprint = request.Adapt<Sprint>();
    sprint.CreatedBy = creatorId;

    context.Sprints.Add(sprint);
    await context.SaveChangesAsync();

    return sprint;
  }

  public async Task<Sprint?> UpdateAsync(int id, int workspaceId, UpdateSprintRequest request)
  {
    var sprint = await context.Sprints
      .FirstOrDefaultAsync(s => s.Id == id && s.WorkspaceId == workspaceId);
    if (sprint == null) return null;

    if (request.Title is not null)
      sprint.Title = request.Title;

    if (request.Description is not null)
      sprint.Description = request.Description;

    if (request.StartDate.HasValue)
      sprint.StartDate = request.StartDate.Value;

    if (request.EndDate.HasValue)
      sprint.EndDate = request.EndDate.Value;

    if (request.Status is not null)
      sprint.Status = request.Status;

    await context.SaveChangesAsync();
    return sprint;
  }

  public async Task<bool> DeleteAsync(int id, int workspaceId)
  {
    var sprint = await context.Sprints
      .FirstOrDefaultAsync(s => s.Id == id && s.WorkspaceId == workspaceId);
    if (sprint == null) return false;

    context.Sprints.Remove(sprint);
    await context.SaveChangesAsync();
    return true;
  }
}
