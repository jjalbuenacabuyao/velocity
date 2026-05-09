namespace Velocity.Application.Features.Tags;

public interface ITagQueryService
{
  Task<TagResponse?> GetByIdAsync(int id);
  Task<IEnumerable<TagResponse>> GetByWorkspaceIdAsync(int workspaceId);
}
