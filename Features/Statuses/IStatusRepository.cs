namespace Velocity.Server.Features.Statuses
{
  public interface IStatusRepository
  {
    Task<StatusResponse?> GetStatusById(int id);
    Task<IEnumerable<StatusResponse>> GetStatusesByProjectId(int projectId);
    Task<StatusResponse> CreateStatus(CreateStatusRequest request, int creatorId);
    Task<StatusResponse?> UpdateStatus(int id, UpdateStatusRequest request);
    Task<bool> DeleteStatus(int id);
  }
}
