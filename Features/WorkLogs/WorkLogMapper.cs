using Velocity.Server.Models;

namespace Velocity.Server.Features.WorkLogs
{
  public static class WorkLogMapper
  {
    public static WorkLogResponseDto ToResponseDto(this WorkLog w) => new()
    {
      Id = w.Id,
      Title = w.Title,
      StartDate = w.StartDate,
      EndDate = w.EndDate,
      Description = w.Description,
      UserId = w.UserId
    };

    public static IEnumerable<WorkLogResponseDto> ToResponseDto(this IEnumerable<WorkLog> workLogs) =>
        workLogs.Select(w => w.ToResponseDto());
  }

}