using Velocity.Application.Common.Abstractions;
using Velocity.Application.Common.Exceptions;

namespace Velocity.Application.Features.Projects;

public interface IProjectService
{
  Task<IEnumerable<MinimalProjectResponse>> GetUserProjectsAsync();
  Task<MinimalProjectResponse> GetProjectByIdAsync(int id);
  Task<MinimalProjectResponse> CreateProjectAsync(CreateProjectRequest request);
}

public sealed class ProjectService(
  IProjectRepository projectRepository,
  IProjectQueryService projectQueryService,
  ICurrentUserService currentUserService
) : IProjectService
{
  public async Task<IEnumerable<MinimalProjectResponse>> GetUserProjectsAsync()
  {
    var user = await currentUserService.GetRequiredCurrentUserAsync();
    return await projectQueryService.GetByUserIdAsync(user.Id);
  }

  public async Task<MinimalProjectResponse> GetProjectByIdAsync(int id)
  {
    var project = await projectQueryService.GetByIdAsync(id);
    return project ?? throw new AppNotFoundException("Project not found.");
  }

  public async Task<MinimalProjectResponse> CreateProjectAsync(CreateProjectRequest request)
  {
    var user = await currentUserService.GetRequiredCurrentUserAsync();

    if (request.Name == "" || request.WorkspaceId == 0)
    {
      throw new AppValidationException(
        "Project name, project code, or workspace id cannot be empty");
    }

    try
    {
      var project = await projectRepository.CreateAsync(request, user.Id);
      var response = await projectQueryService.GetByIdAsync(project.Id);
      return response ?? throw new AppNotFoundException("Project not found.");
    }
    catch (ArgumentException exception)
    {
      throw new AppValidationException(exception.Message);
    }
  }
}
