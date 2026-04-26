namespace Velocity.Application.Common.Abstractions;

public interface ICurrentUserService
{
  Task<User> GetRequiredCurrentUserAsync();
}
