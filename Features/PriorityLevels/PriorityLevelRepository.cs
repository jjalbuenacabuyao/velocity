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
        .ProjectToType<PriorityLevelResponse>()
        .ToListAsync();
    }

    public async Task<PriorityLevelResponse> CreatePriorityLevel(CreatePriorityLevelRequest request)
    {
      var priorityLevel = request.Adapt<PriorityLevel>();

      context.PriorityLevels.Add(priorityLevel);
      await context.SaveChangesAsync();

      return priorityLevel.Adapt<PriorityLevelResponse>();
    }
  }
}