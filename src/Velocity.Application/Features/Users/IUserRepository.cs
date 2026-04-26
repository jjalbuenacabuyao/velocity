namespace Velocity.Application.Features.Users
{
  public interface IUserRepository
  {
    Task<User?> GetByEmailAsync(string email);
    Task<User?> GetByIdAsync(int id);
    Task<User> CreateAsync(CreateUserRequest request);
    Task<User?> UpdateByEmailAsync(string email, UpdateUserRequest request);
  }
}
