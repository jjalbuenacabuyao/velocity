using Mapster;
using Microsoft.EntityFrameworkCore;
using Velocity.Server.Models;

namespace Velocity.Server.Features.Sprints
{
  public class SprintRepository(DataContext context) : ISprintRepository
  {
    public async Task<IEnumerable<SprintResponse>> GetSprintsByWorkspaceId(int workspaceId)
    {
      return await context.Sprints
        .Where(s => s.WorkspaceId == workspaceId)
        .OrderBy(s => s.StartDate)
        .ProjectToType<SprintResponse>()
        .ToListAsync();
    }

    public async Task<SprintResponse?> GetSprintByIdAndWorkspaceId(int id, int workspaceId)
    {
      return await context.Sprints
        .Where(s => s.Id == id && s.WorkspaceId == workspaceId)
        .ProjectToType<SprintResponse>()
        .FirstOrDefaultAsync();
    }

    public async Task<SprintResponse> CreateSprint(CreateSprintRequest request, int creatorId)
    {
      var sprint = request.Adapt<Sprint>();
      sprint.CreatedBy = creatorId;

      context.Sprints.Add(sprint);
      await context.SaveChangesAsync();

      return sprint.Adapt<SprintResponse>();
    }

    public async Task<SprintResponse?> UpdateSprint(int id, int workspaceId, UpdateSprintRequest request)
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

      return sprint.Adapt<SprintResponse>();
    }

    public async Task<bool> DeleteSprint(int id, int workspaceId)
    {
      var sprint = await context.Sprints
        .FirstOrDefaultAsync(s => s.Id == id && s.WorkspaceId == workspaceId);
      if (sprint == null) return false;

      context.Sprints.Remove(sprint);
      await context.SaveChangesAsync();
      return true;
    }
  }
}
