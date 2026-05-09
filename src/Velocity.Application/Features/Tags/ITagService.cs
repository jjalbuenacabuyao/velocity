using Velocity.Application.Common.Abstractions;
using Velocity.Application.Common.Exceptions;

namespace Velocity.Application.Features.Tags;

public interface ITagService
{
  Task<TagResponse> GetTagByIdAsync(int id, int workspaceId);
  Task<IEnumerable<TagResponse>> GetTagsByWorkspaceIdAsync(int workspaceId);
  Task<TagResponse> CreateTagAsync(CreateTagRequest request);
}

public sealed class TagService(
  ITagRepository tagRepository,
  ITagQueryService tagQueryService,
  IWorkspaceRepository workspaceRepository,
  ICurrentUserService currentUserService
) : ITagService
{
  public async Task<TagResponse> GetTagByIdAsync(int id, int workspaceId)
  {
    if (id <= 0)
      throw new AppValidationException("Invalid id");

    await EnsureWorkspaceMemberAsync(workspaceId);

    var tag = await tagQueryService.GetByIdAsync(id);
    if (tag is null || tag.WorkspaceId != workspaceId)
      throw new AppNotFoundException("Tag not found.");

    return tag;
  }

  public async Task<IEnumerable<TagResponse>> GetTagsByWorkspaceIdAsync(int workspaceId)
  {
    await EnsureWorkspaceMemberAsync(workspaceId);

    return await tagQueryService.GetByWorkspaceIdAsync(workspaceId);
  }

  public async Task<TagResponse> CreateTagAsync(CreateTagRequest request)
  {
    var user = await currentUserService.GetRequiredCurrentUserAsync();

    if (request.Title == "")
      throw new AppValidationException("Title is required");

    if (request.Color == "")
      throw new AppValidationException("Color is required");

    await EnsureWorkspaceMemberAsync(request.WorkspaceId, user.Id);

    var tag = await tagRepository.CreateAsync(request, user.Id);
    var response = await tagQueryService.GetByIdAsync(tag.Id);
    return response ?? throw new AppNotFoundException("Tag not found.");
  }

  private async Task EnsureWorkspaceMemberAsync(int workspaceId)
  {
    var user = await currentUserService.GetRequiredCurrentUserAsync();
    await EnsureWorkspaceMemberAsync(workspaceId, user.Id);
  }

  private async Task EnsureWorkspaceMemberAsync(int workspaceId, int userId)
  {
    if (workspaceId <= 0)
      throw new AppValidationException("Invalid workspace id");

    var isMember = await workspaceRepository.IsUserWorkspaceMemberAsync(workspaceId, userId);
    if (!isMember)
      throw new AppValidationException("Invalid workspace id");
  }
}
