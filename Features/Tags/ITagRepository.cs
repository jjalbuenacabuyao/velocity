namespace Velocity.Server.Features.Tags
{
  public interface ITagRepository
  {
    Task<TagResponse?> GetTagById(int id);
    Task<IEnumerable<TagResponse>> GetTagsByProjectId(int projectId);
    Task<TagResponse> CreateTag(CreateTagRequest request, int creatorId);
  }
}
