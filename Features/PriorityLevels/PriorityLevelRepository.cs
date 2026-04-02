using Mapster;
using Microsoft.EntityFrameworkCore;
using Velocity.Server.Models;

namespace Velocity.Server.Features.PriorityLevels
{
  public class PriorityLevelRepository(DataContext context) : IPriorityLevelRepository
  {
    public async Task<PriorityLevelResponse?> GetPriorityLevelById(int id)
    {
      return await context.PriorityLevels
        .Where(pl => pl.Id == id)
        .ProjectToType<PriorityLevelResponse>()
        .FirstOrDefaultAsync();
    }

    public async Task<IEnumerable<PriorityLevelResponse>> GetPriorityLevelsByProjectId(int projectId)
    {
      return await context.PriorityLevels
        .Where(pl => pl.ProjectId == projectId)
        .OrderBy(pl => pl.Order)
        .ProjectToType<PriorityLevelResponse>()
        .ToListAsync();
    }

    public async Task<PriorityLevelResponse> CreatePriorityLevel(CreatePriorityLevelRequest request, int creatorId)
    {
      var priorityLevel = request.Adapt<PriorityLevel>();
      priorityLevel.CreatedBy = creatorId;

      context.PriorityLevels.Add(priorityLevel);
      await context.SaveChangesAsync();

      return priorityLevel.Adapt<PriorityLevelResponse>();
    }

    public async Task<PriorityLevelResponse?> UpdatePriorityLevel(int id, UpdatePriorityLevelRequest request)
    {
      var priorityLevel = await context.PriorityLevels.FirstOrDefaultAsync(pl => pl.Id == id);
      if (priorityLevel == null) return null;

      if (!string.IsNullOrEmpty(request.Title))
      {
        priorityLevel.Title = request.Title;
      }

      if (!string.IsNullOrEmpty(request.Order))
      {
        priorityLevel.Order = request.Order;
      }

      await context.SaveChangesAsync();
      return priorityLevel.Adapt<PriorityLevelResponse>();
    }

    public async Task<bool> DeletePriorityLevel(int id)
    {
      var priorityLevel = await context.PriorityLevels.FindAsync(id);
      if (priorityLevel == null) return false;

      context.PriorityLevels.Remove(priorityLevel);
      await context.SaveChangesAsync();
      return true;
    }
  }
}
