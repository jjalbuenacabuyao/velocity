using Microsoft.EntityFrameworkCore;
using Velocity.Server.Models;

namespace Velocity.Server.Features.Workspaces
{
  public class WorkspaceRepository(DataContext context) : IWorkspaceRepository
  {
    private DataContext _context = context;

    public async Task<Workspace?> GetWorkspaceById(int id)
    {
      return await _context.Set<Workspace>().FindAsync(id);
    }

    public async Task<IEnumerable<Workspace>> GetWorkspaceByUserId(int userId)
    {
      return await _context.Set<Workspace>()
        .Where(w => w.Members.Any(m => m.Id == userId))
        .ToListAsync();
    }

    public async Task<Workspace> CreateWorkspace(Workspace workspace)
    {
      _context.Set<Workspace>().Add(workspace);
      await _context.SaveChangesAsync();
      return workspace;
    }
  }
}