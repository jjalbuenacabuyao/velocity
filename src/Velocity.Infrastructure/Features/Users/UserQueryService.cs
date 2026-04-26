using Mapster;
using Microsoft.EntityFrameworkCore;

namespace Velocity.Infrastructure.Features.Users;

public class UserQueryService(DataContext context) : IUserQueryService
{
  public async Task<UserResponse?> GetByEmailAsync(string email)
  {
    return await context.Users
      .Where(u => u.Email == email)
      .ProjectToType<UserResponse>()
      .FirstOrDefaultAsync();
  }

  public async Task<UserResponse?> GetByIdAsync(int id)
  {
    return await context.Users
      .Where(u => u.Id == id)
      .ProjectToType<UserResponse>()
      .FirstOrDefaultAsync();
  }

  public async Task<IEnumerable<UserResponse>> GetByIdsAsync(IEnumerable<int> ids)
  {
    return await context.Users
      .Where(u => ids.Contains(u.Id))
      .ProjectToType<UserResponse>()
      .ToListAsync();
  }

  public async Task<IEnumerable<UserResponse>> GetAllAsync()
  {
    return await context.Users
      .ProjectToType<UserResponse>()
      .ToListAsync();
  }
}
