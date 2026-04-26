namespace Velocity.Application.Features.Users;

public interface IUserQueryService
{
  Task<UserResponse?> GetByEmailAsync(string email);
  Task<UserResponse?> GetByIdAsync(int id);
  Task<IEnumerable<UserResponse>> GetByIdsAsync(IEnumerable<int> ids);
  Task<IEnumerable<UserResponse>> GetAllAsync();
}
