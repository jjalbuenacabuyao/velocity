namespace Velocity.Application.Features.Tags
{
  public interface ITagRepository
  {
    Task<Tag?> GetByIdAsync(int id);
    Task<Tag> CreateAsync(CreateTagRequest request, int creatorId);
  }
}
