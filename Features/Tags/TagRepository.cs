using Mapster;
using Microsoft.EntityFrameworkCore;
using Velocity.Server.Models;

namespace Velocity.Server.Features.Tags
{
  public class TagRepository(DataContext context) : ITagRepository
  {
    public async Task<TagResponse?> GetTagById(int id)
    {
      return await context.Tags
        .Where(t => t.Id == id)
        .ProjectToType<TagResponse>()
        .FirstOrDefaultAsync();
    }

    public async Task<IEnumerable<TagResponse>> GetTagsByProjectId(int projectId)
    {
      return await context.Tags
        .Where(t => t.ProjectId == projectId)
        .ProjectToType<TagResponse>()
        .ToListAsync();
    }

    public async Task<TagResponse> CreateTag(CreateTagRequest request, int creatorId)
    {
      var tag = request.Adapt<Tag>();
      tag.CreatedBy = creatorId;

      context.Tags.Add(tag);
      await context.SaveChangesAsync();

      return tag.Adapt<TagResponse>();
    }
  }
}
