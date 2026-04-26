namespace Velocity.Application.Features.WorkLogs;

public interface IWorkLogQueryService
{
  Task<WorkLogResponse?> GetByIdAsync(int id);
  Task<IEnumerable<WorkLogResponse>> GetByUserIdAsync(int userId, DateTime startDate, DateTime endDate);
  Task<IEnumerable<WorkLogResponse>?> GetWorkspaceWorkLogsAsync(
    int workspaceId,
    int requesterId,
    DateTime startDate,
    DateTime endDate
  );
}
