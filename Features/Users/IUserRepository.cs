using Velocity.Server.Models;

namespace Velocity.Server.Features.Users
{
  public interface IUserRepository
  {
    Task<User?> GetMe(string email);
    Task<User> CreateUser(User user);
  }
}
