namespace Velocity.Application.Features.PriorityLevels
{
  public interface IPriorityLevelRepository
  {
    Task<PriorityLevel?> GetByIdAsync(int id);
    Task<PriorityLevel> CreateAsync(CreatePriorityLevelRequest request, int creatorId);
    Task<PriorityLevel?> UpdateAsync(int id, UpdatePriorityLevelRequest request);
    Task<bool> DeleteAsync(int id);
  }
}
