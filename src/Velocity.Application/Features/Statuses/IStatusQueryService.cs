namespace Velocity.Application.Features.Statuses;

public interface IStatusQueryService
{
  Task<StatusResponse?> GetByIdAsync(int id);
  Task<IEnumerable<StatusResponse>> GetByProjectIdAsync(int projectId);
}
