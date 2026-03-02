namespace Velocity.Server.Features.Statuses
{
  public interface IStatusRepository
  {
    Task<StatusResponse?> GetStatusById(int id);
    Task<IEnumerable<StatusResponse>> GetStatusesByProjectId(int projectId);
    Task<StatusResponse> CreateStatus(CreateStatusRequest request);
  }
}