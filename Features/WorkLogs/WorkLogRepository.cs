using Microsoft.EntityFrameworkCore;
using Velocity.Server.Models;

namespace Velocity.Server.Features.WorkLogs
{
  public class WorkLogRepository(DataContext context) : IWorkLogRepository
  {
    private readonly DataContext _context = context;

    public async Task<WorkLog?> GetWorkLogById(int id)
    {
      return await _context.Set<WorkLog>().FindAsync(id);
    }

    public async Task<WorkLog> AddWorkLog(WorkLog workLog)
    {
      _context.Set<WorkLog>().Add(workLog);
      await _context.SaveChangesAsync();
      return workLog;
    }

    public async Task<IEnumerable<WorkLog>> GetWorkLogs(
      int userId,
      DateTime startDate,
      DateTime endDate
    )
    {
      return await _context.Set<WorkLog>()
          .Where(w =>
              w.UserId == userId &&
              w.StartDate <= endDate &&
              w.EndDate >= startDate)
          .OrderBy(w => w.StartDate)
          .ToListAsync();
    }

    public async Task<WorkLog?> UpdateWorkLog(WorkLog workLog)
    {
      var existing = await _context.Set<WorkLog>()
                                         .FirstOrDefaultAsync(w => w.Id == workLog.Id);

      if (existing == null)
        return null;

      existing.Title = workLog.Title;
      existing.StartDate = workLog.StartDate;
      existing.EndDate = workLog.EndDate;
      existing.Description = workLog.Description;
      existing.UserId = workLog.UserId;

      await _context.SaveChangesAsync();
      return existing;
    }

    public async Task<bool> DeleteWorkLog(int id)
    {
      var entity = await _context.Set<WorkLog>().FindAsync(id);
      if (entity == null) return false;

      _context.Set<WorkLog>().Remove(entity);
      await _context.SaveChangesAsync();
      return true;
    }
  }
}