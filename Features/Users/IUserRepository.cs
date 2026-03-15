using Velocity.Server.Features.Users.DTOs;
using Velocity.Server.Models;

namespace Velocity.Server.Features.Users
{
  public interface IUserRepository
  {
    Task<UserResponse?> GetMe(string email);
    Task<IEnumerable<UserResponse>> GetUsersByIds(IEnumerable<int> ids);
    Task<IEnumerable<UserResponse>> GetAll();
    Task<UserResponse> CreateUser(CreateUserRequest request);
    Task<UserResponse?> SaveMe(string email, UpdateUserRequest request);
  }
}
