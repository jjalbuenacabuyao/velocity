using Velocity.Server.Features.Users.DTOs;
using Velocity.Server.Models;

namespace Velocity.Server.Features.Users
{
  public interface IUserRepository
  {
    Task<User?> GetMe(string email);
    Task<IEnumerable<User>> GetUsersByIds(IEnumerable<int> ids);
    Task<IEnumerable<User>> GetAll();
    Task<User> CreateUser(User dto);
  }
}
