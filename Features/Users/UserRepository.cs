using Mapster;
using Microsoft.EntityFrameworkCore;
using Velocity.Server.Features.Users.DTOs;
using Velocity.Server.Models;

namespace Velocity.Server.Features.Users
{
  public class UserRepository(DataContext context) : IUserRepository
  {
    public async Task<UserResponse?> GetMe(string email)
    {
      return await context.Users
        .Where(u => u.Email == email)
        .ProjectToType<UserResponse>()
        .FirstOrDefaultAsync();
    }

    public async Task<IEnumerable<UserResponse>> GetUsersByIds(IEnumerable<int> ids)
    {
      return await context.Users
        .Where(u => ids.Contains(u.Id))
        .ProjectToType<UserResponse>()
        .ToListAsync();
    }

    public async Task<IEnumerable<UserResponse>> GetAll()
    {
      return await context.Users
        .ProjectToType<UserResponse>()
        .ToListAsync();
    }

    public async Task<UserResponse> CreateUser(CreateUserRequest request)
    {
      var user = request.Adapt<User>();

      context.Users.Add(user);
      await context.SaveChangesAsync();

      return user.Adapt<UserResponse>();
    }

    public async Task<UserResponse?> SaveMe(string email, UpdateUserRequest request)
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

      return user.Adapt<UserResponse>();
    }
  }
}
