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

  public async Task<IEnumerable<TagResponse>> GetByProjectIdAsync(int projectId)
  {
    return await context.Tags
      .Where(t => t.ProjectId == projectId)
      .ProjectToType<TagResponse>()
      .ToListAsync();
  }
}
