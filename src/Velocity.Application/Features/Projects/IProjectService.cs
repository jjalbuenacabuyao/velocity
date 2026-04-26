using Velocity.Application.Common.Abstractions;
using Velocity.Application.Common.Exceptions;

namespace Velocity.Application.Features.Projects;

public interface IProjectService
{
  Task<IEnumerable<MinimalProjectResponse>> GetUserProjectsAsync();
  Task<MinimalProjectResponse> GetProjectByIdAsync(int id);
  Task<MinimalProjectResponse> CreateProjectAsync(CreateProjectRequest request);
  Task<MinimalProjectResponse> UpdateProjectDefaultsAsync(int projectId, UpdateProjectDefaultsRequest request);
}

public sealed class ProjectService(
  IProjectRepository projectRepository,
  IProjectQueryService projectQueryService,
  IStatusRepository statusRepository,
  IPriorityLevelRepository priorityLevelRepository,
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

    if (request.Name == "" || request.ProjectCode == "" || request.WorkspaceId == 0)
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

  public async Task<MinimalProjectResponse> UpdateProjectDefaultsAsync(
    int projectId,
    UpdateProjectDefaultsRequest request
  )
  {
    if (projectId <= 0)
      throw new AppValidationException("Invalid project id");

    var project = await projectRepository.GetByIdAsync(projectId);
    if (project is null)
      throw new AppNotFoundException("Project not found.");

    if (request.DefaultStatusId.HasValue)
    {
      var status = await statusRepository.GetByIdAsync(request.DefaultStatusId.Value);
      if (status is null || status.ProjectId != projectId)
        throw new AppValidationException("Invalid default status id");
    }

    if (request.DefaultPriorityLevelId.HasValue)
    {
      var priorityLevel = await priorityLevelRepository.GetByIdAsync(request.DefaultPriorityLevelId.Value);
      if (priorityLevel is null || priorityLevel.ProjectId != projectId)
        throw new AppValidationException("Invalid default priority level id");
    }

    var updatedProject = await projectRepository.UpdateDefaultsAsync(projectId, request);
    if (updatedProject is null)
      throw new AppNotFoundException("Project not found.");

    var response = await projectQueryService.GetByIdAsync(updatedProject.Id);
    return response ?? throw new AppNotFoundException("Project not found.");
  }
}
