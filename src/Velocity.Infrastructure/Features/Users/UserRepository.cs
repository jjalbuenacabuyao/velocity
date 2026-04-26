using Mapster;
using Microsoft.EntityFrameworkCore;

namespace Velocity.Infrastructure.Features.Users;

public class UserRepository(DataContext context) : IUserRepository
{
  public Task<User?> GetByEmailAsync(string email)
  {
    return context.Users.FirstOrDefaultAsync(u => u.Email == email);
  }

  public Task<User?> GetByIdAsync(int id)
  {
    return context.Users.FirstOrDefaultAsync(u => u.Id == id);
  }

  public async Task<User> CreateAsync(CreateUserRequest request)
  {
    var user = request.Adapt<User>();

    context.Users.Add(user);
    await context.SaveChangesAsync();

    return user;
  }

  public async Task<User?> UpdateByEmailAsync(string email, UpdateUserRequest request)
  {
    var user = await context.Users.FirstOrDefaultAsync(u => u.Email == email);
    if (user == null) return null;

    if (request.FirstName is not null)
      user.FirstName = request.FirstName;

    if (request.LastName is not null)
      user.LastName = request.LastName;

    if (request.Thumbnail is not null)
      user.Thumbnail = request.Thumbnail;

    await context.SaveChangesAsync();

    return user;
  }
}
