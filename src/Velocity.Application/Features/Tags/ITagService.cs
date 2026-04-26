using Velocity.Application.Common.Abstractions;
using Velocity.Application.Common.Exceptions;

namespace Velocity.Application.Features.Tags;

public interface ITagService
{
  Task<TagResponse> GetTagByIdAsync(int id, int projectId);
  Task<IEnumerable<TagResponse>> GetTagsByProjectIdAsync(int projectId);
  Task<TagResponse> CreateTagAsync(CreateTagRequest request);
}

public sealed class TagService(
  ITagRepository tagRepository,
  ITagQueryService tagQueryService,
  IProjectRepository projectRepository,
  ICurrentUserService currentUserService
) : ITagService
{
  public async Task<TagResponse> GetTagByIdAsync(int id, int projectId)
  {
    if (id <= 0)
      throw new AppValidationException("Invalid id");

    if (projectId <= 0)
      throw new AppValidationException("Invalid project id");

    var tag = await tagQueryService.GetByIdAsync(id);
    if (tag is null || tag.ProjectId != projectId)
      throw new AppNotFoundException("Tag not found.");

    return tag;
  }

  public async Task<IEnumerable<TagResponse>> GetTagsByProjectIdAsync(int projectId)
  {
    if (projectId <= 0)
      throw new AppValidationException("Invalid project id");

    var project = await projectRepository.GetByIdAsync(projectId);
    if (project is null)
      throw new AppValidationException("Invalid project id");

    return await tagQueryService.GetByProjectIdAsync(projectId);
  }

  public async Task<TagResponse> CreateTagAsync(CreateTagRequest request)
  {
    var user = await currentUserService.GetRequiredCurrentUserAsync();

    if (request.Title == "")
      throw new AppValidationException("Title is required");

    if (request.Color == "")
      throw new AppValidationException("Color is required");

    if (request.ProjectId <= 0)
      throw new AppValidationException("Invalid project id");

    var project = await projectRepository.GetByIdAsync(request.ProjectId);
    if (project is null)
      throw new AppValidationException("Invalid project id");

    var tag = await tagRepository.CreateAsync(request, user.Id);
    var response = await tagQueryService.GetByIdAsync(tag.Id);
    return response ?? throw new AppNotFoundException("Tag not found.");
  }
}
