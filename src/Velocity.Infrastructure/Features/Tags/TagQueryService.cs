using Mapster;
using Microsoft.EntityFrameworkCore;

namespace Velocity.Infrastructure.Features.Tags;

public class TagQueryService(DataContext context) : ITagQueryService
{
  public async Task<TagResponse?> GetByIdAsync(int id)
  {
    return await context.Tags
      .Where(t => t.Id == id)
      .ProjectToType<TagResponse>()
      .FirstOrDefaultAsync();
  }

  public async Task<IEnumerable<TagResponse>> GetByWorkspaceIdAsync(int workspaceId)
  {
    return await context.Tags
      .Where(t => t.WorkspaceId == workspaceId)
      .ProjectToType<TagResponse>()
      .ToListAsync();
  }
}
