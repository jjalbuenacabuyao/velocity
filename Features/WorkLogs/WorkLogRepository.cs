using Mapster;
using Microsoft.EntityFrameworkCore;
using Velocity.Server.Models;

namespace Velocity.Server.Features.WorkLogs
{
  public class WorkLogRepository(DataContext context) : IWorkLogRepository
  {

    public async Task<WorkLogResponse?> GetWorkLogById(int id)
    {
      return await context.WorkLogs
        .Where(wl => wl.Id == id)
        .ProjectToType<WorkLogResponse>()
        .FirstOrDefaultAsync();
    }

    public async Task<WorkLogResponse> AddWorkLog(CreateWorkLogRequest request, int creatorId)
    {
      var workLog = request.Adapt<WorkLog>();
      workLog.UserId = creatorId;
      workLog.CreatedBy = creatorId;

      context.WorkLogs.Add(workLog);
      await context.SaveChangesAsync();

      return workLog.Adapt<WorkLogResponse>();
    }

    public async Task<IEnumerable<WorkLogResponse>> GetWorkLogs(
      int userId,
      DateTime startDate,
      DateTime endDate
    )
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

    public async Task<IEnumerable<WorkLogResponse>?> GetWorkspaceWorkLogs(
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

    public async Task<WorkLogResponse?> UpdateWorkLog(int id, UpdateWorkLogRequest workLog, int userId)
    {
      var existing = await context.WorkLogs.FirstOrDefaultAsync(w => w.Id == id);

      if (existing == null)
        return null;

      existing.Title = workLog.Title;
      existing.StartDate = workLog.StartDate;
      existing.EndDate = workLog.EndDate;
      existing.Description = workLog.Description;
      existing.UserId = userId;
      existing.IsAllDay = workLog.IsAllDay;

      await context.SaveChangesAsync();
      return existing.Adapt<WorkLogResponse>();
    }

    public async Task<bool> DeleteWorkLog(int id)
    {
      var entity = await context.WorkLogs.FindAsync(id);
      if (entity == null) return false;

      context.WorkLogs.Remove(entity);
      await context.SaveChangesAsync();
      return true;
    }
  }
}
