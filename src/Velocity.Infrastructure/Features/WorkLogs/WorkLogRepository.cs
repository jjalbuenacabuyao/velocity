using Mapster;
using Microsoft.EntityFrameworkCore;

namespace Velocity.Infrastructure.Features.WorkLogs;

public class WorkLogRepository(DataContext context) : IWorkLogRepository
{
  public Task<WorkLog?> GetByIdAsync(int id)
  {
    return context.WorkLogs.FirstOrDefaultAsync(w => w.Id == id);
  }

  public async Task<WorkLog> AddAsync(CreateWorkLogRequest request, int creatorId)
  {
    var workLog = request.Adapt<WorkLog>();
    workLog.UserId = creatorId;
    workLog.CreatedBy = creatorId;

    context.WorkLogs.Add(workLog);
    await context.SaveChangesAsync();

    return workLog;
  }

  public async Task<WorkLog?> UpdateAsync(int id, UpdateWorkLogRequest workLog, int userId)
  {
    var existing = await context.WorkLogs.FirstOrDefaultAsync(w => w.Id == id);
    if (existing == null) return null;

    existing.Title = workLog.Title;
    existing.StartDate = workLog.StartDate;
    existing.EndDate = workLog.EndDate;
    existing.Description = workLog.Description;
    existing.UserId = userId;
    existing.IsAllDay = workLog.IsAllDay;

    await context.SaveChangesAsync();
    return existing;
  }

  public async Task<bool> DeleteAsync(int id)
  {
    var entity = await context.WorkLogs.FindAsync(id);
    if (entity == null) return false;

    context.WorkLogs.Remove(entity);
    await context.SaveChangesAsync();
    return true;
  }
}
