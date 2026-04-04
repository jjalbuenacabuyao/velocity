using Mapster;
using Microsoft.EntityFrameworkCore;
using System.Linq.Expressions;
using Velocity.Server.Models;

namespace Velocity.Server.Features.Sprints
{
  public class SprintRepository(DataContext context) : ISprintRepository
  {
    private static readonly Expression<Func<Sprint, SprintResponse>> SprintResponseProjection = sprint => new SprintResponse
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

    public async Task<IEnumerable<SprintResponse>> GetSprintsByWorkspaceId(int workspaceId)
    {
      return await context.Sprints
        .Where(s => s.WorkspaceId == workspaceId)
        .OrderBy(s => s.StartDate)
        .Select(SprintResponseProjection)
        .ToListAsync();
    }

    public async Task<SprintResponse?> GetSprintByIdAndWorkspaceId(int id, int workspaceId)
    {
      return await context.Sprints
        .Where(s => s.Id == id && s.WorkspaceId == workspaceId)
        .Select(SprintResponseProjection)
        .FirstOrDefaultAsync();
    }

    public async Task<SprintResponse> CreateSprint(CreateSprintRequest request, int creatorId)
    {
      var sprint = request.Adapt<Sprint>();
      sprint.CreatedBy = creatorId;

      context.Sprints.Add(sprint);
      await context.SaveChangesAsync();

      return await context.Sprints
        .Where(s => s.Id == sprint.Id)
        .Select(SprintResponseProjection)
        .FirstAsync();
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

      return await context.Sprints
        .Where(s => s.Id == sprint.Id && s.WorkspaceId == workspaceId)
        .Select(SprintResponseProjection)
        .FirstAsync();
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
