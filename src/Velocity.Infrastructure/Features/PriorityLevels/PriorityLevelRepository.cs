using Mapster;
using Microsoft.EntityFrameworkCore;

namespace Velocity.Infrastructure.Features.PriorityLevels;

public class PriorityLevelRepository(DataContext context) : IPriorityLevelRepository
{
  public Task<PriorityLevel?> GetByIdAsync(int id)
  {
    return context.PriorityLevels.FirstOrDefaultAsync(pl => pl.Id == id);
  }

  public async Task<PriorityLevel> CreateAsync(CreatePriorityLevelRequest request, int creatorId)
  {
    var priorityLevel = request.Adapt<PriorityLevel>();
    priorityLevel.CreatedBy = creatorId;

    context.PriorityLevels.Add(priorityLevel);
    await context.SaveChangesAsync();

    return priorityLevel;
  }

  public async Task<PriorityLevel?> UpdateAsync(int id, UpdatePriorityLevelRequest request)
  {
    var priorityLevel = await context.PriorityLevels.FirstOrDefaultAsync(pl => pl.Id == id);
    if (priorityLevel == null) return null;

    if (!string.IsNullOrEmpty(request.Title))
      priorityLevel.Title = request.Title;

    if (!string.IsNullOrEmpty(request.Order))
      priorityLevel.Order = request.Order;

    if (!string.IsNullOrEmpty(request.Icon))
      priorityLevel.Icon = request.Icon;

    await context.SaveChangesAsync();
    return priorityLevel;
  }

  public async Task<bool> DeleteAsync(int id)
  {
    var priorityLevel = await context.PriorityLevels.FindAsync(id);
    if (priorityLevel == null) return false;

    context.PriorityLevels.Remove(priorityLevel);
    await context.SaveChangesAsync();
    return true;
  }
}
