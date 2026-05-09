using Mapster;
using Microsoft.EntityFrameworkCore;

namespace Velocity.Infrastructure.Features.PriorityLevels;

public class PriorityLevelQueryService(DataContext context) : IPriorityLevelQueryService
{
  public async Task<PriorityLevelResponse?> GetByIdAsync(int id)
  {
    return await context.PriorityLevels
      .Where(pl => pl.Id == id)
      .ProjectToType<PriorityLevelResponse>()
      .FirstOrDefaultAsync();
  }

  public async Task<IEnumerable<PriorityLevelResponse>> GetByWorkspaceIdAsync(int workspaceId)
  {
    return await context.PriorityLevels
      .Where(pl => pl.WorkspaceId == workspaceId)
      .OrderBy(pl => pl.Order)
      .ProjectToType<PriorityLevelResponse>()
      .ToListAsync();
  }
}
