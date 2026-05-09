using Mapster;
using Microsoft.EntityFrameworkCore;

namespace Velocity.Infrastructure.Features.Statuses;

public class StatusQueryService(DataContext context) : IStatusQueryService
{
  public async Task<StatusResponse?> GetByIdAsync(int id)
  {
    return await context.Statuses
      .Where(s => s.Id == id)
      .ProjectToType<StatusResponse>()
      .FirstOrDefaultAsync();
  }

  public async Task<IEnumerable<StatusResponse>> GetByWorkspaceIdAsync(int workspaceId)
  {
    return await context.Statuses
      .Where(s => s.WorkspaceId == workspaceId)
      .ProjectToType<StatusResponse>()
      .ToListAsync();
  }
}
