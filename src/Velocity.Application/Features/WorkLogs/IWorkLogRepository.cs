namespace Velocity.Application.Features.WorkLogs
{
  public interface IWorkLogRepository
  {
    Task<WorkLog?> GetByIdAsync(int id);
    Task<WorkLog> AddAsync(CreateWorkLogRequest task, int creatorId);
    Task<WorkLog?> UpdateAsync(int id, UpdateWorkLogRequest task, int userId);
    Task<bool> DeleteAsync(int id);
  }
}
