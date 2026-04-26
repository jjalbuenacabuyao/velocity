using Mapster;
using Microsoft.EntityFrameworkCore;

namespace Velocity.Infrastructure.Features.Tags;

public class TagRepository(DataContext context) : ITagRepository
{
  public Task<Tag?> GetByIdAsync(int id)
  {
    return context.Tags.FirstOrDefaultAsync(t => t.Id == id);
  }

  public async Task<Tag> CreateAsync(CreateTagRequest request, int creatorId)
  {
    var tag = request.Adapt<Tag>();
    tag.CreatedBy = creatorId;

    context.Tags.Add(tag);
    await context.SaveChangesAsync();

    return tag;
  }
}
