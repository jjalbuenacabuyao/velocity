using Mapster;
using Microsoft.EntityFrameworkCore;

namespace Velocity.Infrastructure.Features.WorkLogs;

public class WorkLogQueryService(DataContext context) : IWorkLogQueryService
{
  public async Task<WorkLogResponse?> GetByIdAsync(int id)
  {
    return await context.WorkLogs
      .Where(wl => wl.Id == id)
      .ProjectToType<WorkLogResponse>()
      .FirstOrDefaultAsync();
  }

  public async Task<IEnumerable<WorkLogResponse>> GetByUserIdAsync(int userId, DateTime startDate, DateTime endDate)
  {
    return await context.WorkLogs
      .Where(w =>
        w.UserId == userId &&
        w.StartDate <= endDate &&
        w.EndDate >= startDate)
      .ProjectToType<WorkLogResponse>()
      .OrderBy(w => w.StartDate)
      .ToListAsync();
  }

  public async Task<IEnumerable<WorkLogResponse>?> GetWorkspaceWorkLogsAsync(
    int workspaceId,
    int requesterId,
    DateTime startDate,
    DateTime endDate
  )
  {
    var hasAccess = await context.Workspaces
      .AnyAsync(w => w.Id == workspaceId && w.Members.Any(m => m.Id == requesterId));

    if (!hasAccess)
      return null;

    return await context.WorkLogs
      .Where(w =>
        w.User.Workspaces.Any(workspace => workspace.Id == workspaceId) &&
        w.StartDate <= endDate &&
        w.EndDate >= startDate)
      .ProjectToType<WorkLogResponse>()
      .OrderBy(w => w.StartDate)
      .ToListAsync();
  }
}
