using Microsoft.EntityFrameworkCore;
using Velocity.Server.Models;

namespace Velocity.Server.Features.Users
{
  public class UserRepository(DataContext context) : IUserRepository
  {
    private readonly DataContext _context = context;

    public async Task<User?> GetMe(string email)
    {
      return await _context.Set<User>().Where(u => u.Email == email).FirstOrDefaultAsync();
    }

    public async Task<IEnumerable<User>> GetUsersByIds(IEnumerable<int> ids)
    {
      return await _context.Set<User>()
        .Where(u => ids.Contains(u.Id))
        .ToListAsync();
    }

    public async Task<IEnumerable<User>> GetAll()
    {
      return await _context.Set<User>().ToListAsync();
    }

    public async Task<User> CreateUser(User user)
    {
      _context.Set<User>().Add(user);
      await _context.SaveChangesAsync();
      return user;
    }
  }
}