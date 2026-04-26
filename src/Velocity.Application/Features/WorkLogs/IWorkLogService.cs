namespace Velocity.Application.Features.WorkLogs;

public interface IWorkLogService
{
  Task<IEnumerable<WorkLogResponse>> GetWorkLogsAsync(DateTime startDate, DateTime endDate);
  Task<WorkLogResponse> GetByIdAsync(int id);
  Task<WorkLogResponse> CreateAsync(CreateWorkLogRequest request);
  Task<WorkLogResponse> UpdateAsync(int id, UpdateWorkLogRequest request);
  Task DeleteAsync(int id);
}

public sealed class WorkLogService(
  IWorkLogRepository workLogRepository,
  IWorkLogQueryService workLogQueryService,
  ICurrentUserService currentUserService,
  IWorkLogRealtimeNotifier workLogRealtimeNotifier
) : IWorkLogService
{
  public async Task<IEnumerable<WorkLogResponse>> GetWorkLogsAsync(DateTime startDate, DateTime endDate)
  {
    if (startDate > endDate)
      throw new AppValidationException("startDate cannot be greater than endDate.");

    var user = await currentUserService.GetRequiredCurrentUserAsync();
    return await workLogQueryService.GetByUserIdAsync(user.Id, startDate, endDate);
  }

  public async Task<WorkLogResponse> GetByIdAsync(int id)
  {
    var workLog = await workLogQueryService.GetByIdAsync(id);
    return workLog ?? throw new AppNotFoundException("Work log not found.");
  }

  public async Task<WorkLogResponse> CreateAsync(CreateWorkLogRequest request)
  {
    var user = await currentUserService.GetRequiredCurrentUserAsync();

    if (request.Title == "")
      throw new AppValidationException("Title cannot be empty.");

    if (request.StartDate > request.EndDate)
      throw new AppValidationException("StartDate cannot be greater than EndDate.");

    var created = await workLogRepository.AddAsync(request, user.Id);
    var response = await workLogQueryService.GetByIdAsync(created.Id);
    if (response is null)
      throw new AppNotFoundException("Work log not found.");

    await workLogRealtimeNotifier.NotifyWorkLogCreated(response);
    return response;
  }

  public async Task<WorkLogResponse> UpdateAsync(int id, UpdateWorkLogRequest request)
  {
    var user = await currentUserService.GetRequiredCurrentUserAsync();

    var existingWorkLog = await workLogRepository.GetByIdAsync(id);
    if (existingWorkLog is null)
      throw new AppNotFoundException("Work log not found.");

    if (existingWorkLog.UserId != user.Id)
      throw new AppUnauthorizedException("You are not allowed to modify this work log.");

    var updated = await workLogRepository.UpdateAsync(id, request, user.Id);
    if (updated is null)
      throw new AppNotFoundException("Work log not found.");

    var response = await workLogQueryService.GetByIdAsync(updated.Id);
    if (response is null)
      throw new AppNotFoundException("Work log not found.");

    await workLogRealtimeNotifier.NotifyWorkLogUpdated(response);
    return response;
  }

  public async Task DeleteAsync(int id)
  {
    var user = await currentUserService.GetRequiredCurrentUserAsync();

    var existingWorkLog = await workLogRepository.GetByIdAsync(id);
    if (existingWorkLog is null)
      throw new AppNotFoundException("Work log not found.");

    if (existingWorkLog.UserId != user.Id)
      throw new AppUnauthorizedException("You are not allowed to modify this work log.");

    var deleted = await workLogRepository.DeleteAsync(id);
    if (!deleted)
      throw new AppNotFoundException("Work log not found.");

    await workLogRealtimeNotifier.NotifyWorkLogRemoved(new WorkLogRemovedResponse
    {
      WorkLogId = id,
      UserId = existingWorkLog.UserId
    });
  }
}
