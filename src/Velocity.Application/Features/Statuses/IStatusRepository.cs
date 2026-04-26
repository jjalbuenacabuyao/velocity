namespace Velocity.Application.Features.Statuses
{
  public interface IStatusRepository
  {
    Task<Status?> GetByIdAsync(int id);
    Task<Status> CreateAsync(CreateStatusRequest request, int creatorId);
    Task<Status?> UpdateAsync(int id, UpdateStatusRequest request);
    Task<bool> DeleteAsync(int id);
  }
}
