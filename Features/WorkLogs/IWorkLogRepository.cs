using Velocity.Server.Models;

namespace Velocity.Server.Features.WorkLogs
{
  public interface IWorkLogRepository
  {
    Task<WorkLogResponse?> GetWorkLogById(int id);
    Task<IEnumerable<WorkLogResponse>> GetWorkLogs(int userId, DateTime startDate, DateTime endDate);
    Task<IEnumerable<WorkLogResponse>?> GetWorkspaceWorkLogs(
      int workspaceId,
      int requesterId,
      DateTime startDate,
      DateTime endDate
    );
    Task<WorkLogResponse> AddWorkLog(CreateWorkLogRequest task, int creatorId);
    Task<WorkLogResponse?> UpdateWorkLog(int id, UpdateWorkLogRequest task, int userId);
    Task<bool> DeleteWorkLog(int id);
  }
}
