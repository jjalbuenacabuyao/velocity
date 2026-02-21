using Velocity.Server.Features.Users.DTOs;
using Velocity.Server.Models;

namespace Velocity.Server.Features.Users
{
  public static class UserMapper
  {
    public static UserResponseDto ToResponseDto(this User u) => new()
    {
      Id = u.Id,
      Email = u.Email,
      FirstName = u.FirstName,
      LastName = u.LastName
    };

    public static IEnumerable<UserResponseDto> ToResponseDto(this IEnumerable<User> users) =>
        users.Select(w => w.ToResponseDto());
  }
}