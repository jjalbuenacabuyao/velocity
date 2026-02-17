using Velocity.Server.Models;

namespace Velocity.Server.Features.WorkLogs
{
  public interface IWorkLogRepository
  {
    Task<WorkLog?> GetWorkLogById(int id);
    Task<IEnumerable<WorkLog>> GetWorkLogs(int userId, DateTime startDate, DateTime endDate);
    Task<WorkLog> AddWorkLog(WorkLog task);
    Task<WorkLog?> UpdateWorkLog(WorkLog task);
    Task<bool> DeleteWorkLog(int id);
  }
}
