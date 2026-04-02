namespace Velocity.Server.Features.PriorityLevels
{
  public interface IPriorityLevelRepository
  {
    Task<PriorityLevelResponse?> GetPriorityLevelById(int id);
    Task<IEnumerable<PriorityLevelResponse>> GetPriorityLevelsByProjectId(int projectId);
    Task<PriorityLevelResponse> CreatePriorityLevel(CreatePriorityLevelRequest request, int creatorId);
    Task<PriorityLevelResponse?> UpdatePriorityLevel(int id, UpdatePriorityLevelRequest request);
    Task<bool> DeletePriorityLevel(int id);
  }
}
